
"use client";

import { useState } from "react";
import {
  Check,
  ChevronDown,
  Ruler,
  Save,
} from "lucide-react";

import {
  formatCentimeters,
  isModel,
  modelNames,
  models,
  sizes,
  type Model,
} from "@/data/site";

import { ShirtDrawing } from "./ShirtDrawing";
import type {
  Attendance,
  Invitation,
} from "@/lib/types";

type Draft = {
  id: string;
  attendance: Attendance;
  model: Model | null;
  size: string | null;
};

export function GuestRsvp({
  invitation,
}: {
  invitation: Invitation;
}) {
  const [entries, setEntries] = useState<Draft[]>(() =>
    invitation.people.map((person) => ({
      id: person.id,
      attendance: person.attendance,
      model: person.model,
      size: person.size,
    }))
  );

  const [lockedIds, setLockedIds] = useState<string[]>(
    () =>
      invitation.people
        .filter(
          (person) =>
            person.attendance !== "pending"
        )
        .map((person) => person.id)
  );

  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const [message, setMessage] = useState("");

  const isLocked = (id: string) =>
    lockedIds.includes(id);

  const pending = entries.filter(
    (entry) => !isLocked(entry.id)
  ).length;

  const ready =
    pending > 0 &&
    entries.every(
      (entry) =>
        isLocked(entry.id) ||
        entry.attendance === "no" ||
        (
          entry.attendance === "yes" &&
          isModel(entry.model) &&
          sizes[entry.model].some(
            (size) => size.code === entry.size
          )
        )
    );

  function update(
    id: string,
    fields: Partial<Draft>
  ) {
    if (isLocked(id) || busy) return;

    setEntries((current) =>
      current.map((entry) =>
        entry.id === id
          ? { ...entry, ...fields }
          : entry
      )
    );

    setMessage("");
  }

  async function save() {
    if (!ready || busy) return;

    setBusy(true);
    setMessage("");

    try {
      const response = await fetch(
        `/api/convites/${invitation.code}/respostas`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            responses: entries,
          }),
        }
      );

      const data = await response.json().catch(
        () => ({
          error: `Erro HTTP ${response.status}.`,
        })
      );

      if (!response.ok) {
        throw new Error(
          data.error ||
          "Não foi possível salvar as respostas."
        );
      }

      setLockedIds(
        entries.map((entry) => entry.id)
      );

      setSaved(true);
      setMessage(
        "Respostas confirmadas com sucesso!"
      );
    } catch (error) {
      setSaved(false);

      setMessage(
        error instanceof Error
          ? error.message
          : "Falha ao salvar. Confira as respostas."
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="guest-form">
      {invitation.people.map((person, index) => {
        const row = entries.find(
          (entry) => entry.id === person.id
        );

        if (!row) return null;

        const locked = isLocked(person.id);

        const size = row.model
          ? sizes[row.model].find(
              (item) => item.code === row.size
            )
          : null;

        return (
          <section
            key={person.id}
            className="person-card"
            aria-labelledby={`person-${person.id}`}
          >
            <div className="person-card-head">
              <span className="person-index">
                {String(index + 1).padStart(2, "0")}
              </span>

              <h3 id={`person-${person.id}`}>
                {person.name}
              </h3>
            </div>

            {locked ? (
              <div
                className="form-feedback ok"
                role="status"
              >
                <Check size={16} />

                {row.attendance === "yes" ? (
                  <span>
                    Presença confirmada ·{" "}
                    {row.model
                      ? modelNames[row.model]
                      : "Abadá"}

                    {row.size
                      ? ` · ${row.size}`
                      : ""}

                    {size &&
                      ` (${formatCentimeters(size.length)} × ${formatCentimeters(size.width)} cm)`}
                  </span>
                ) : (
                  <span>Ausência registrada.</span>
                )}
              </div>
            ) : (
              <>
                <p className="form-question">
                  Você vai à festa?
                </p>

                <div
                  className="attendance-pills"
                  role="group"
                  aria-label={`Presença de ${person.name}`}
                >
                  <button
                    type="button"
                    aria-pressed={
                      row.attendance === "yes"
                    }
                    className={
                      row.attendance === "yes"
                        ? "is-selected"
                        : ""
                    }
                    onClick={() =>
                      update(person.id, {
                        attendance: "yes",
                      })
                    }
                  >
                    {row.attendance === "yes" && (
                      <Check size={16} />
                    )}
                    Sim, vou!
                  </button>

                  <button
                    type="button"
                    aria-pressed={
                      row.attendance === "no"
                    }
                    className={
                      row.attendance === "no"
                        ? "is-selected"
                        : ""
                    }
                    onClick={() =>
                      update(person.id, {
                        attendance: "no",
                        model: null,
                        size: null,
                      })
                    }
                  >
                    Não poderei ir
                  </button>
                </div>

                {row.attendance === "yes" && (
                  <div className="shirt-choices">
                    <p className="form-question">
                      1. Escolha o modelo do abadá
                    </p>

                    <div
                      className="shirt-grid"
                      role="group"
                      aria-label={`Modelo de ${person.name}`}
                    >
                      {models.map((model) => (
                        <button
                          key={model}
                          type="button"
                          className={
                            `shirt-choice ${
                              row.model === model
                                ? "is-selected"
                                : ""
                            }`
                          }
                          aria-pressed={
                            row.model === model
                          }
                          onClick={() =>
                            update(person.id, {
                              model,
                              size:
                                row.model === model
                                  ? row.size
                                  : null,
                            })
                          }
                        >
                          <span className="shirt-pic">
                            <ShirtDrawing model={model} />
                          </span>

                          <span>
                            {modelNames[model]}
                          </span>

                          {row.model === model && (
                            <Check
                              className="shirt-check"
                              size={16}
                            />
                          )}
                        </button>
                      ))}
                    </div>

                    {row.model && (
                      <>
                        <p className="form-question size-question">
                          2. Escolha o tamanho
                        </p>

                        <div
                          className="size-pills"
                          role="group"
                          aria-label={`Tamanho de ${person.name}`}
                        >
                          {sizes[row.model].map(
                            (item) => (
                              <button
                                key={item.code}
                                type="button"
                                aria-pressed={
                                  row.size === item.code
                                }
                                className={
                                  row.size === item.code
                                    ? "is-selected"
                                    : ""
                                }
                                onClick={() =>
                                  update(person.id, {
                                    size: item.code,
                                  })
                                }
                              >
                                {item.code}
                              </button>
                            )
                          )}
                        </div>

                        {row.size && (
                          <p className="size-selection">
                            <Check size={14} />
                            {modelNames[row.model]} —{" "}
                            {row.size} selecionado
                          </p>
                        )}

                        <details className="measure-guide">
                          <summary>
                            <Ruler size={16} />
                            Como escolher o tamanho?
                            <ChevronDown
                              className="guide-chevron"
                              size={16}
                            />
                          </summary>

                          <div className="measure-body">
                            <p>
                              Estenda sobre uma mesa
                              uma camiseta que veste bem.
                              Meça{" "}
                              <strong>
                                de axila a axila
                              </strong>{" "}
                              (largura) e{" "}
                              <strong>
                                do ombro até a barra
                              </strong>{" "}
                              (comprimento).
                            </p>

                            <div className="measure-sketch">
                              <ShirtDrawing
                                model={row.model}
                              />

                              <span className="measure-line measure-line-width">
                                ↔ largura
                              </span>

                              <span className="measure-line measure-line-height">
                                ↕ comprimento
                              </span>
                            </div>

                            <table>
                              <thead>
                                <tr>
                                  <th>Tamanho</th>
                                  <th>Comprimento</th>
                                  <th>Largura</th>
                                </tr>
                              </thead>

                              <tbody>
                                {sizes[row.model].map(
                                  (item) => (
                                    <tr key={item.code}>
                                      <td>
                                        {item.code}
                                      </td>

                                      <td>
                                        {formatCentimeters(
                                          item.length
                                        )}{" "}
                                        cm
                                      </td>

                                      <td>
                                        {formatCentimeters(
                                          item.width
                                        )}{" "}
                                        cm
                                      </td>
                                    </tr>
                                  )
                                )}
                              </tbody>
                            </table>

                            <small>
                              Medidas aproximadas.
                              Se estiver entre tamanhos,
                              considere o maior para mais
                              conforto.
                            </small>
                          </div>
                        </details>
                      </>
                    )}
                  </div>
                )}

                {row.attendance === "no" && (
                  <p className="decline-note">
                    Sua ausência será registrada
                    ao confirmar.
                  </p>
                )}
              </>
            )}
          </section>
        );
      })}

      <div className="rsvp-actions">
        {pending > 0 ? (
          <>
            <button
              type="button"
              className="btn btn-rose save-rsvp"
              disabled={!ready || busy}
              onClick={save}
            >
              <Save size={17} />
              {busy
                ? "Salvando..."
                : "Confirmar respostas"}
            </button>

            {!ready && (
              <p>
                Responda para todas as pessoas
                pendentes e escolha os abadás
                de quem for participar.
              </p>
            )}
          </>
        ) : (
          <p className="form-feedback ok">
            <Check size={16} />
            Todas as respostas deste convite
            estão registradas.
          </p>
        )}

        {message && (
          <p
            role="status"
            className={
              `form-feedback ${
                saved ? "ok" : "error"
              }`
            }
          >
            {message}
          </p>
        )}
      </div>
    </div>
  );
}
