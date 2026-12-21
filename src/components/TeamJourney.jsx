import { useMemo } from "react";
import { sprite } from "../lib/data";
import { journey, timeline, hmPlan } from "../lib/wizard";

const key = b => `${b.role}|${b.name}`;

// L'équipe au fil de l'aventure : avant chaque champion, la forme de chacun, les attaques qu'il a vraiment
// (celles du build en gras, celles qu'il remplacera en clair) et les attaques du build qui arrivent plus tard.
// `open` : tout déplier (guide imprimable) ; sinon chaque combat se déplie au toucher.
export function TeamTimeline({ team, bosses, gen, open = false }) {
  const rows = useMemo(() => {
    const verdicts = new Map(journey(team, bosses, gen).map(j => [key(j.boss), j]));
    return timeline(team, bosses, gen).map(t => ({ ...t, verdict: verdicts.get(key(t.boss)) }));
  }, [team, bosses, gen]);
  if (!rows.length) return null;

  return (
    <ol className={`timeline${open ? " open" : ""}`}>
      {rows.map((t, k) => {
        const v = t.verdict;
        const head = (
          <>
            <span className="tl-boss"><strong>{t.boss.name}</strong> <span className="muted small">niv. {t.level}</span></span>
            {v && <span className={`tl-verdict trip-${v.cls}`}>{v.label}</span>}
            {v?.heroForm && (
              <span className="tl-hero">
                <img src={sprite(v.heroForm.id)} alt="" width="32" height="32" loading="lazy" />
                {v.heroForm.name}{v.tm ? ` + ${v.tm.name}` : ""}
              </span>
            )}
          </>
        );
        const body = (
          <ul className="tl-members">
            {t.members.map(({ member, form, now, build }) => {
              const later = build.filter(b => !b.ready);
              return (
                <li key={member.pokemon.id} className={form ? "" : "absent"}>
                  <img src={sprite((form || member.pokemon).id)} alt="" width="40" height="40" loading="lazy" />
                  <div>
                    <strong>{form ? form.name : member.pokemon.name}</strong>
                    {!form && <span className="muted small"> pas encore là</span>}
                    {form && form.id !== member.pokemon.id && <span className="muted small"> (deviendra {member.pokemon.name})</span>}
                    {form && (
                      <span className="tl-moves">
                        {now.map(({ move, build: b }) => (
                          <span key={move.id} className={`move-chip${b ? "" : " stopgap"}`} data-type={move.type}>{move.name}</span>
                        ))}
                        {!now.length && <span className="muted small">pas encore d'attaque offensive</span>}
                      </span>
                    )}
                    {form && later.length > 0 && (
                      <span className="tl-later muted small">Plus tard : {later.map(b => b.move.name).join(", ")}</span>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        );
        return open
          ? <li key={k} className="tl-row"><div className="tl-head">{head}</div>{body}</li>
          : <li key={k} className="tl-row"><details><summary className="tl-head">{head}</summary>{body}</details></li>;
      })}
    </ol>
  );
}

// Les CS obligatoires de la version : qui les porte, qui pourrait les apprendre, et l'esclave à CS s'il en manque.
export function HmSummary({ data, game, team }) {
  const plan = useMemo(() => hmPlan(data, game, team), [data, game, team]);
  if (!plan) return null;
  return (
    <div className="hm-summary">
      <ul className="hm-list">
        {plan.rows.map(({ hm, holders, learners }) => (
          <li key={hm.id} className={holders.length ? "ok" : "missing"}>
            <span className="move-chip" data-type={hm.type}>{hm.name}</span>
            <span>
              {holders.length ? holders.map(m => m.pokemon.name).join(", ")
                : learners.length ? `Personne ne l'a dans son build (${learners.map(m => m.pokemon.name).join(", ")} ${learners.length > 1 ? "peuvent" : "peut"} l'apprendre)`
                : "Personne dans l'équipe ne peut l'apprendre"}
            </span>
          </li>
        ))}
      </ul>
      {plan.slave && (
        <p className="hm-slave">
          <img src={sprite(plan.slave.pokemon.id)} alt="" width="48" height="48" loading="lazy" />
          <span>
            <strong>Esclave à CS : {plan.slave.pokemon.name}</strong>{" "}
            apprend {plan.slave.can.map(h => h.name).join(", ")}
            {plan.slave.missing.length ? ` (il manque encore ${plan.slave.missing.map(h => h.name).join(", ")})` : ""}.
            {" "}Tu le prends avec toi quand une CS est nécessaire, à la place d'un membre (échange au PC).
          </span>
        </p>
      )}
      {plan.hard && (
        <p className="muted small">Dans ce jeu, une CS ne s'oublie pas toute seule (il faut trouver le personnage qui fait oublier les capacités) : mieux vaut choisir d'avance qui la porte.</p>
      )}
    </div>
  );
}
