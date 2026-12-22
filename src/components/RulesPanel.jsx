import { useEffect, useRef, useState } from "react";
import { SETTINGS, MY_RULES, saveMyRules } from "../lib/rules";

// « Mes règles » : chacun règle à sa façon les règles du site, sur son appareil. Les notes, les builds et
// les combats contre les champions se recalculent avec (la page se recharge pour tout reprendre).
const GROUPS = ["Note", "Poids dans la note", "Temps de jeu", "Attaques et CT", "Attaques et talents", "Solo", "Parcours", "Combats contre les champions"];

export default function RulesPanel({ onClose }) {
  const dialog = useRef(null);
  const [values, setValues] = useState(() => Object.fromEntries(SETTINGS.map(s => [s.key, s.key in MY_RULES ? MY_RULES[s.key] : s.def])));
  useEffect(() => { const el = dialog.current; if (el && !el.open) { el.showModal(); el.focus(); } }, []);
  const set = (k, v) => setValues(x => ({ ...x, [k]: v }));
  const changed = SETTINGS.filter(s => values[s.key] !== s.def);
  const apply = () => {
    saveMyRules(Object.fromEntries(changed.map(s => [s.key, values[s.key]])));
    location.reload();
  };
  const reset = () => { saveMyRules({}); location.reload(); };

  return (
    <dialog ref={dialog} tabIndex={-1} className="editor rules-dialog" onClose={onClose} aria-label="Mes règles">
      <div className="editor-inner">
        <header className="guide-head">
          <div>
            <p className="brand">Mode expert</p>
            <h2>Mes règles</h2>
          </div>
          <button className="close" onClick={onClose} aria-label="Fermer">×</button>
        </header>
        <div className="guide-body">
          <p className="muted small">
            Change les règles à ta façon : les notes, les builds proposés et les combats contre les champions se
            recalculent avec. C'est enregistré sur cet appareil seulement, pour toutes les versions (mode guidé compris).
          </p>
          {GROUPS.filter(g => SETTINGS.some(s => s.group === g)).map(group => (
            <section key={group} className="rules-group">
              <h3>{group}</h3>
              <ul className="rules-list">
                {SETTINGS.filter(s => s.group === group).map(s => (
                  <li key={s.key} className={values[s.key] !== s.def ? "changed" : ""}>
                    {s.kind === "bool" ? (
                      <label className="check big">
                        <input type="checkbox" checked={values[s.key]} onChange={e => set(s.key, e.target.checked)} />
                        <span><strong>{s.label}</strong><span className="muted small">{s.hint}</span></span>
                      </label>
                    ) : (
                      <label className="rules-number">
                        <span><strong>{s.label}</strong><span className="muted small">{s.hint} Par défaut : {s.def}.</span></span>
                        <input type="number" min={s.min} max={s.max} step={s.step} value={values[s.key]}
                          onChange={e => set(s.key, Math.max(s.min, Math.min(s.max, Number(e.target.value) || 0)))} />
                      </label>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          ))}
          <div className="wizard-final">
            <button className="primary-button" onClick={apply}>Appliquer mes règles</button>
            <button className="link-button" onClick={reset}>Revenir aux règles du site</button>
          </div>
        </div>
      </div>
    </dialog>
  );
}
