  import { Button } from "../components/ui/controls";
  import { Widget } from "../widgets/WidgetPage";
  import { PageHeader } from "../components/ui/primitives";
  import { useNavStore } from "../nav/NavContext";
  import { setAppSetting, useAppSetting } from "../settings/appSettings";
  import { SettingRow, ToolOptions } from "../components/ui/ToolOptions";
  import { useBestScores } from "../lib/useBestScore";
  import { BEAT_LAB_PREFIX } from "../lib/scoreKeys";
  import { assessRhythm } from "./rhythmAssessment";
  export function RhythmAssessmentPage() {
    const nav = useNavStore();
    const best = useBestScores(BEAT_LAB_PREFIX);
    const mode = useAppSetting("groove.beatLab.recommendationMode");
    const assessment = assessRhythm(best, mode);
    const practise = () => {
      setAppSetting("groove.beatLab.beatId", assessment.recommended.id);
      setAppSetting("groove.beatLab.bpm", assessment.recommended.bpm);
      nav.push("practice", { id: "beats", title: "GROOVE · Beat Lab" });
    };
    return (
      <>
        <Widget id="game" className="rhythm-assessment">
          <PageHeader title="Rhythm assessment" />
          <p className="hint">A compact view of your saved Beat Lab bests. It recommends practice; it does not turn one attempt into a permanent skill judgment.</p>
          <div className="rhythm-assessment-summary">
            <div><strong className="num">{assessment.coveragePercent}%</strong><span>curriculum tried</span></div>
            <div><strong className="num">{assessment.average ?? "—"}</strong><span>average best</span></div>
            <div><strong>{assessment.strongest?.family ?? "—"}</strong><span>strongest family</span></div>
          </div>
          <ul className="rhythm-family-list" aria-label="Rhythm family progress">
            {assessment.families.map((family) => (
              <li key={family.family}>
                <span><strong>{family.family}</strong><small>{family.attempted}/{family.total} tried</small></span>
                <span className="num">{family.average ?? "—"}</span>
              </li>
            ))}
          </ul>
          <div className="rhythm-recommendation">
            <p className="eyebrow">Recommended next</p>
            <h3>{assessment.recommended.name}</h3>
            <p>{assessment.recommendationReason}</p>
            <Button size="lg" icon="play" onPress={practise}>Open in Beat Lab</Button>
          </div>
        </Widget>
        <Widget id="options" className="game-options">
          <ToolOptions>
          <SettingRow id="groove.beatLab.recommendationMode" />
        </ToolOptions>
      </Widget>
    </>
  );
}
