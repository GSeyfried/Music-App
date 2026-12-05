//! Compressed MusicXML (`.mxl`): a zip archive whose `META-INF/container.xml`
//! names the score file. Only what `.mxl` needs is read: stored and deflated
//! entries, no ZIP64, no encryption.

use crate::musicxml::ImportError;
use crate::xml;

/// Largest uncompressed score accepted (protects against zip bombs).
pub const MAX_UNCOMPRESSED: usize = 64 * 1024 * 1024;

pub fn is_zip(bytes: &[u8]) -> bool {
    bytes.starts_with(b"PK\x03\x04")
}

struct Entry {
    name: String,
    method: u16,
    compressed: usize,
    uncompressed: usize,
    local_offset: usize,
}

fn u16_at(b: &[u8], i: usize) -> Option<u16> {
    Some(u16::from_le_bytes(b.get(i..i + 2)?.try_into().ok()?))
}

fn u32_at(b: &[u8], i: usize) -> Option<u32> {
    Some(u32::from_le_bytes(b.get(i..i + 4)?.try_into().ok()?))
}

fn err(msg: &str) -> ImportError {
    ImportError::Archive(msg.to_string())
}

fn entries(b: &[u8]) -> Result<Vec<Entry>, ImportError> {
    // End of central directory: last occurrence of its signature within 64 KiB + 22 of the end.
    let min = b.len().saturating_sub(65_535 + 22);
    let eocd = (min..b.len().saturating_sub(21))
        .rev()
        .find(|&i| u32_at(b, i) == Some(0x0605_4b50))
        .ok_or_else(|| err("the archive is damaged (no central directory)"))?;
    let count = u16_at(b, eocd + 10).ok_or_else(|| err("damaged directory"))? as usize;
    let cd_offset = u32_at(b, eocd + 16).ok_or_else(|| err("damaged directory"))? as usize;
    if cd_offset == 0xFFFF_FFFF {
        return Err(err("ZIP64 archives are not supported"));
    }
    let mut out = Vec::with_capacity(count);
    let mut p = cd_offset;
    for _ in 0..count {
        if u32_at(b, p) != Some(0x0201_4b50) {
            return Err(err("damaged directory entry"));
        }
        let flags = u16_at(b, p + 8).unwrap_or(0);
        let method = u16_at(b, p + 10).unwrap_or(0);
        let compressed = u32_at(b, p + 20).unwrap_or(0) as usize;
        let uncompressed = u32_at(b, p + 24).unwrap_or(0) as usize;
        let name_len = u16_at(b, p + 28).unwrap_or(0) as usize;
        let extra_len = u16_at(b, p + 30).unwrap_or(0) as usize;
        let comment_len = u16_at(b, p + 32).unwrap_or(0) as usize;
        let local_offset = u32_at(b, p + 42).unwrap_or(0) as usize;
        let name = b.get(p + 46..p + 46 + name_len).ok_or_else(|| err("damaged entry name"))?;
        if flags & 1 != 0 {
            return Err(err("encrypted archives are not supported"));
        }
        out.push(Entry { name: String::from_utf8_lossy(name).into_owned(), method, compressed, uncompressed, local_offset });
        p += 46 + name_len + extra_len + comment_len;
    }
    Ok(out)
}

fn read(b: &[u8], e: &Entry) -> Result<Vec<u8>, ImportError> {
    let p = e.local_offset;
    if u32_at(b, p) != Some(0x0403_4b50) {
        return Err(err("damaged file entry"));
    }
    let name_len = u16_at(b, p + 26).unwrap_or(0) as usize;
    let extra_len = u16_at(b, p + 28).unwrap_or(0) as usize;
    let start = p + 30 + name_len + extra_len;
    let data = b.get(start..start + e.compressed).ok_or_else(|| err("truncated archive"))?;
    if e.uncompressed > MAX_UNCOMPRESSED {
        return Err(err("the score inside the archive is too large"));
    }
    match e.method {
        0 => Ok(data.to_vec()),
        8 => miniz_oxide::inflate::decompress_to_vec_with_limit(data, MAX_UNCOMPRESSED)
            .map_err(|_| err("could not decompress the score")),
        m => Err(ImportError::Archive(format!("unsupported compression method {m}"))),
    }
}

/// The score document inside an `.mxl` archive.
pub fn extract_score(bytes: &[u8]) -> Result<Vec<u8>, ImportError> {
    let list = entries(bytes)?;
    let container = list.iter().find(|e| e.name.eq_ignore_ascii_case("META-INF/container.xml"));
    let rootfile = match container {
        Some(c) => {
            let text = crate::musicxml::decode_text(&read(bytes, c)?)?;
            let root = xml::parse(&text)?;
            root.path("rootfiles")
                .and_then(|r| {
                    r.children_named("rootfile")
                        .find(|f| f.attr("media-type").is_none_or(|m| m.contains("musicxml")))
                        .or_else(|| r.child("rootfile"))
                })
                .and_then(|f| f.attr("full-path"))
                .map(str::to_string)
        }
        None => None,
    };
    let entry = match rootfile {
        Some(path) => list.iter().find(|e| e.name == path),
        None => list.iter().find(|e| {
            let n = e.name.to_ascii_lowercase();
            !n.starts_with("meta-inf/") && (n.ends_with(".xml") || n.ends_with(".musicxml"))
        }),
    }
    .ok_or_else(|| err("no score file in the archive"))?;
    read(bytes, entry)
}

#[cfg(test)]
pub(crate) mod tests {
    use super::*;

    /// Build a stored (uncompressed) or deflated zip in memory, for tests.
    pub fn zip(files: &[(&str, &[u8])], deflate: bool) -> Vec<u8> {
        let mut out = Vec::new();
        let mut central = Vec::new();
        for (name, data) in files {
            let offset = out.len() as u32;
            let (method, body) = if deflate {
                (8u16, miniz_oxide::deflate::compress_to_vec(data, 6))
            } else {
                (0u16, data.to_vec())
            };
            let crc = 0u32; // not checked by the reader
            out.extend_from_slice(&0x0403_4b50u32.to_le_bytes());
            out.extend_from_slice(&[20, 0, 0, 0]);
            out.extend_from_slice(&method.to_le_bytes());
            out.extend_from_slice(&[0; 4]);
            out.extend_from_slice(&crc.to_le_bytes());
            out.extend_from_slice(&(body.len() as u32).to_le_bytes());
            out.extend_from_slice(&(data.len() as u32).to_le_bytes());
            out.extend_from_slice(&(name.len() as u16).to_le_bytes());
            out.extend_from_slice(&0u16.to_le_bytes());
            out.extend_from_slice(name.as_bytes());
            out.extend_from_slice(&body);
            central.extend_from_slice(&0x0201_4b50u32.to_le_bytes());
            central.extend_from_slice(&[20, 0, 20, 0, 0, 0]);
            central.extend_from_slice(&method.to_le_bytes());
            central.extend_from_slice(&[0; 4]);
            central.extend_from_slice(&crc.to_le_bytes());
            central.extend_from_slice(&(body.len() as u32).to_le_bytes());
            central.extend_from_slice(&(data.len() as u32).to_le_bytes());
            central.extend_from_slice(&(name.len() as u16).to_le_bytes());
            central.extend_from_slice(&[0; 12]);
            central.extend_from_slice(&offset.to_le_bytes());
            central.extend_from_slice(name.as_bytes());
        }
        let cd_offset = out.len() as u32;
        out.extend_from_slice(&central);
        out.extend_from_slice(&0x0605_4b50u32.to_le_bytes());
        out.extend_from_slice(&[0; 4]);
        out.extend_from_slice(&(files.len() as u16).to_le_bytes());
        out.extend_from_slice(&(files.len() as u16).to_le_bytes());
        out.extend_from_slice(&(central.len() as u32).to_le_bytes());
        out.extend_from_slice(&cd_offset.to_le_bytes());
        out.extend_from_slice(&[0; 2]);
        out
    }

    #[test]
    fn finds_rootfile_through_container() {
        let container = br#"<?xml version="1.0"?><container><rootfiles><rootfile full-path="score/song.xml" media-type="application/vnd.recordare.musicxml+xml"/></rootfiles></container>"#;
        for deflate in [false, true] {
            let z = zip(&[("META-INF/container.xml", container), ("score/song.xml", b"<score-partwise/>")], deflate);
            assert!(is_zip(&z));
            assert_eq!(extract_score(&z).unwrap(), b"<score-partwise/>");
        }
    }

    #[test]
    fn falls_back_to_first_xml_and_rejects_garbage() {
        let z = zip(&[("a.musicxml", b"<x/>")], true);
        assert_eq!(extract_score(&z).unwrap(), b"<x/>");
        assert!(extract_score(b"PK\x03\x04 not a zip").is_err());
    }
}
