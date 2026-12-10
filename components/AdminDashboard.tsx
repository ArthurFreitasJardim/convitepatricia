
"use client";

import {
  useMemo,
  useState,
  type FormEvent,
} from "react";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  ChevronDown,
  Copy,
  ExternalLink,
  LogOut,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Share2,
  Shirt,
  Trash2,
  Users,
  Clock,
  X,
} from "lucide-react";

import {
  modelNames,
  models,
  sizes,
  formatCentimeters,
  type Model,
} from "@/data/site";

import {
  invitationStatus,
  type Invitation,
} from "@/lib/types";

import styles from "./AdminDashboard.module.css";

type EditablePerson = {
  id: string | null;
  name: string;
  answered: boolean;
};

type DialogMode = "create" | "edit" | null;

export function AdminDashboard({
  initial,
}: {
  initial: Invitation[];
}) {
  const router = useRouter();

  const [mode, setMode] = useState<DialogMode>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState("");

  const [people, setPeople] = useState<EditablePerson[]>([
    { id: null, name: "", answered: false },
  ]);

  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [dialogError, setDialogError] = useState("");
  const [newCode, setNewCode] = useState("");
  const [filter, setFilter] = useState("");
  const [opened, setOpened] = useState<string | null>(null);

  const filtered = useMemo(
    () =>
      initial.filter((item) =>
        item.title
          .toLocaleLowerCase("pt-BR")
          .includes(filter.toLocaleLowerCase("pt-BR"))
      ),
    [initial, filter]
  );

  const stats = useMemo(() => {
    const all = initial.flatMap((group) => group.people);

    const confirmed = all.filter(
      (person) => person.attendance === "yes"
    );

    const counts = {} as Record<
      Model,
      Record<string, number>
    >;

    for (const model of models) {
      counts[model] = {};

      for (const size of sizes[model]) {
        counts[model][size.code] = confirmed.filter(
          (person) =>
            person.model === model &&
            person.size === size.code
        ).length;
      }
    }

    return {
      people: all.length,
      yes: confirmed.length,
      no: all.filter(
        (person) => person.attendance === "no"
      ).length,
      pending: all.filter(
        (person) => person.attendance === "pending"
      ).length,
      counts,
    };
  }, [initial]);

  const urlFor = (code: string) =>
    `${window.location.origin}/c/${code}`;

  async function copy(code: string) {
    try {
      await navigator.clipboard.writeText(urlFor(code));
      setMessage("Link copiado para compartilhar.");
    } catch {
      setMessage(`Copie este link: ${urlFor(code)}`);
    }
  }

  async function share(code: string) {
    if (navigator.share) {
      try {
        await navigator.share({
          title: "Paty — 50 Carnavais",
          text: "Seu convite para a festa da Paty ♡",
          url: urlFor(code),
        });

        return;
      } catch (error) {
        if (
          error instanceof DOMException &&
          error.name === "AbortError"
        ) {
          return;
        }
      }
    }

    await copy(code);
  }

  function openCreate() {
    setMode("create");
    setEditingId(null);
    setTitle("");

    setPeople([
      { id: null, name: "", answered: false },
    ]);

    setDialogError("");
  }

  function openEdit(group: Invitation) {
    setMode("edit");
    setEditingId(group.id);
    setTitle(group.title);

    setPeople(
      group.people.map((person) => ({
        id: person.id,
        name: person.name,
        answered: person.attendance !== "pending",
      }))
    );

    setDialogError("");
  }

  function closeDialog() {
    if (busy) return;

    setMode(null);
    setEditingId(null);
    setDialogError("");
  }

  function changeName(
    index: number,
    value: string
  ) {
    setPeople((current) =>
      current.map((person, i) =>
        i === index
          ? { ...person, name: value }
          : person
      )
    );
  }

  function removePerson(index: number) {
    setPeople((current) => {
      if (
        current.length <= 1 ||
        current[index].answered
      ) {
        return current;
      }

      return current.filter((_, i) => i !== index);
    });
  }

  function addPerson() {
    setPeople((current) =>
      current.length >= 20
        ? current
        : [
            ...current,
            {
              id: null,
              name: "",
              answered: false,
            },
          ]
    );
  }

  async function saveDialog(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    if (busy || !mode) return;

    if (people.some((person) => !person.name.trim())) {
      setDialogError(
        "Preencha o nome de todas as pessoas."
      );
      return;
    }

    setBusy(true);
    setDialogError("");

    try {
      const editing = mode === "edit";

      const endpoint = editing
        ? `/api/admin/invitations/${editingId}`
        : "/api/admin/invitations";

      const response = await fetch(endpoint, {
        method: editing ? "PUT" : "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(
          editing
            ? {
                title: title.trim(),
                people: people.map(
                  ({ id, name }) => ({
                    id,
                    name: name.trim(),
                  })
                ),
              }
            : {
                title: title.trim(),
                names: people.map(
                  (person) => person.name.trim()
                ),
              }
        ),
      });

      const data = await response.json().catch(
        () => ({
          error: `Erro HTTP ${response.status}.`,
        })
      );

      if (!response.ok) {
        throw new Error(
          data.error ||
          "Não foi possível salvar o convite."
        );
      }

      if (!editing) {
        setNewCode(data.invitation.code);
        setOpened(data.invitation.id);
      }

      setMessage(
        editing
          ? `Convite “${title.trim()}” atualizado. As respostas anteriores foram preservadas.`
          : `Convite “${title.trim()}” criado com sucesso.`
      );

      setMode(null);
      setEditingId(null);

      router.refresh();
    } catch (error) {
      setDialogError(
        error instanceof Error
          ? error.message
          : "Falha ao salvar."
      );
    } finally {
      setBusy(false);
    }
  }

  async function remove(group: Invitation) {
    const answered = group.people.some(
      (person) => person.attendance !== "pending"
    );

    if (answered) {
      setMessage(
        "Este convite já tem respostas. Para proteger esses registros, a exclusão foi bloqueada."
      );
      return;
    }

    if (
      !window.confirm(
        `Excluir o convite “${group.title}” e suas pessoas pendentes?`
      )
    ) {
      return;
    }

    setBusy(true);
    setMessage("");

    try {
      const response = await fetch(
        `/api/admin/invitations/${group.id}`,
        { method: "DELETE" }
      );

      const data = await response.json().catch(
        () => ({
          error: "Resposta inválida do servidor.",
        })
      );

      if (!response.ok) {
        throw new Error(
          data.error || "Não foi possível excluir."
        );
      }

      setMessage("Convite excluído.");
      router.refresh();
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Falha ao excluir."
      );
    } finally {
      setBusy(false);
    }
  }

  async function logout() {
    await fetch("/api/admin/logout", {
      method: "POST",
    });

    router.refresh();
  }

  const cards = [
    {
      label: "Convites criados",
      value: initial.length,
      icon: <Users size={20} />,
    },
    {
      label: "Pessoas convidadas",
      value: stats.people,
      icon: <Users size={20} />,
    },
    {
      label: "Confirmadas",
      value: stats.yes,
      icon: <CheckCircle2 size={20} />,
    },
    {
      label: "Aguardando resposta",
      value: stats.pending,
      icon: <Clock size={20} />,
    },
    {
      label: "Abadás",
      value: stats.yes,
      icon: <Shirt size={20} />,
    },
  ];

  return (
    <main className="admin-page">
      <div className="admin-container">
        <header className="admin-head">
          <div>
            <p className="eyebrow">
              PATY · 50 CARNAVAIS
            </p>

            <h1>Painel da festa</h1>

            <p>
              Convites, pessoas e abadás — tudo em
              um só lugar.
            </p>
          </div>

          <div className="admin-head-actions">
            <button
              type="button"
              className="admin-simple"
              onClick={() => router.refresh()}
            >
              <RefreshCw size={15} />
              Atualizar
            </button>

            <button
              type="button"
              className="admin-simple"
              onClick={logout}
            >
              <LogOut size={16} />
              Sair
            </button>
          </div>
        </header>

        <div className="admin-metrics">
          {cards.map((card) => (
            <article
              className="metric"
              key={card.label}
            >
              <span>
                {card.icon}
                {card.label}
              </span>

              <strong>{card.value}</strong>
            </article>
          ))}
        </div>

        <section className="dashboard-panel">
          <div className="dashboard-section-head">
            <div>
              <p className="eyebrow">
                ORGANIZAÇÃO
              </p>

              <h2>Lista de convites</h2>

              <p>
                Abra um título para ver respostas,
                editar nomes ou compartilhar.
              </p>
            </div>

            <button
              type="button"
              className="btn btn-rose admin-create"
              onClick={openCreate}
            >
              <Plus size={17} />
              Criar novo convite
            </button>
          </div>

          {message && (
            <p
              className="admin-alert"
              role="status"
            >
              {message}
            </p>
          )}

          {newCode && (
            <div className="last-created">
              <span>Último convite criado</span>

              <button
                type="button"
                onClick={() => copy(newCode)}
              >
                <Copy size={15} />
                Copiar link
              </button>

              <button
                type="button"
                onClick={() => share(newCode)}
              >
                <Share2 size={15} />
                Compartilhar
              </button>
            </div>
          )}

          <label className="admin-filter">
            <Search size={18} />

            <input
              aria-label="Buscar convite"
              placeholder="Buscar título do convite..."
              value={filter}
              onChange={(event) =>
                setFilter(event.target.value)
              }
            />
          </label>

          {!initial.length && (
            <p className="admin-blank">
              Nenhum convite criado. Clique em
              Criar novo convite.
            </p>
          )}

          {!!initial.length &&
            !filtered.length && (
              <p className="admin-blank">
                Nenhum convite corresponde à pesquisa.
              </p>
            )}

          <div className="admin-invites">
            {filtered.map((group) => {
              const isOpen =
                opened === group.id;

              const confirmed =
                group.people.filter(
                  (person) =>
                    person.attendance === "yes"
                ).length;

              const hasAnswers =
                group.people.some(
                  (person) =>
                    person.attendance !== "pending"
                );

              return (
                <article
                  className="admin-invite"
                  key={group.id}
                >
                  <button
                    type="button"
                    className="admin-invite-heading"
                    aria-expanded={isOpen}
                    onClick={() =>
                      setOpened(
                        isOpen ? null : group.id
                      )
                    }
                  >
                    <span className="invite-icon">
                      <Users size={19} />
                    </span>

                    <span className="admin-invite-label">
                      <strong>
                        {group.title}
                      </strong>

                      <small>
                        {group.people.length}{" "}
                        {group.people.length === 1
                          ? "pessoa"
                          : "pessoas"}
                        {" · "}
                        {invitationStatus(
                          group.people
                        )}
                        {" · "}
                        {confirmed}{" "}
                        {confirmed === 1
                          ? "confirmada"
                          : "confirmadas"}
                      </small>
                    </span>

                    <ChevronDown
                      className={
                        isOpen ? "rotated" : ""
                      }
                      size={20}
                    />
                  </button>

                  {isOpen && (
                    <div className="admin-invite-expanded">
                      <div className="table-scroll">
                        <table>
                          <thead>
                            <tr>
                              <th>Convidado</th>
                              <th>Presença</th>
                              <th>Modelo</th>
                              <th>Tamanho</th>
                            </tr>
                          </thead>

                          <tbody>
                            {group.people.map(
                              (person) => (
                                <tr key={person.id}>
                                  <td>
                                    {person.name}
                                  </td>

                                  <td>
                                    <span
                                      className={
                                        `status status-${person.attendance}`
                                      }
                                    >
                                      {person.attendance === "yes"
                                        ? "Confirmado"
                                        : person.attendance === "no"
                                          ? "Não vai"
                                          : "Pendente"}
                                    </span>
                                  </td>

                                  <td>
                                    {person.model
                                      ? modelNames[
                                          person.model
                                        ]
                                      : "—"}
                                  </td>

                                  <td>
                                    {person.size ?? "—"}
                                  </td>
                                </tr>
                              )
                            )}
                          </tbody>
                        </table>
                      </div>

                      <div className="admin-invite-controls">
                        <button
                          type="button"
                          onClick={() =>
                            openEdit(group)
                          }
                        >
                          <Pencil size={15} />
                          Editar convite
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            share(group.code)
                          }
                        >
                          <Share2 size={15} />
                          Compartilhar
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            copy(group.code)
                          }
                        >
                          <Copy size={15} />
                          Copiar link
                        </button>

                        <a
                          href={`/c/${group.code}`}
                          target="_blank"
                          rel="noreferrer"
                        >
                          <ExternalLink size={15} />
                          Abrir
                        </a>

                        {!hasAnswers && (
                          <button
                            type="button"
                            className="danger"
                            disabled={busy}
                            onClick={() =>
                              remove(group)
                            }
                          >
                            <Trash2 size={15} />
                            Excluir
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        </section>

        <section className="dashboard-panel">
          <div className="dashboard-section-head">
            <div>
              <p className="eyebrow">
                RESUMO GERAL
              </p>

              <h2>
                Abadás por modelo e tamanho
              </h2>

              <p>
                Medidas fornecidas pela organização:
                comprimento × largura da peça, em cm.
              </p>
            </div>

            <div className="total-pill">
              {stats.yes} abadás confirmados
            </div>
          </div>

          <div className="dashboard-sizes">
            {models.map((model) => (
              <article
                className="model-summary"
                key={model}
              >
                <div className="summary-head">
                  <h3>
                    {modelNames[model]}
                  </h3>

                  <strong>
                    {Object.values(
                      stats.counts[model]
                    ).reduce(
                      (total, count) =>
                        total + count,
                      0
                    )}
                  </strong>
                </div>

                <div className={styles.sizeTableWrap}>
                  <table className={styles.sizeTable}>
                    <thead>
                      <tr>
                        <th>Tamanho</th>
                        <th>Comp.</th>
                        <th>Larg.</th>
                        <th>Qtd.</th>
                      </tr>
                    </thead>

                    <tbody>
                      {sizes[model].map((size) => (
                        <tr key={size.code}>
                          <th>
                            {size.code}
                          </th>

                          <td>
                            {formatCentimeters(
                              size.length
                            )}{" "}
                            cm
                          </td>

                          <td>
                            {formatCentimeters(
                              size.width
                            )}{" "}
                            cm
                          </td>

                          <td
                            className={styles.quantity}
                          >
                            {
                              stats.counts[model][
                                size.code
                              ]
                            }
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </article>
            ))}
          </div>

          <p className="panel-note">
            Não vão: {stats.no} · Aguardando
            resposta: {stats.pending}. O resumo
            não altera nenhum registro.
          </p>
        </section>
      </div>

      {mode && (
        <div
          className="dialog-scrim"
          onMouseDown={(event) => {
            if (
              event.target ===
              event.currentTarget
            ) {
              closeDialog();
            }
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="dialog-title"
            className="create-dialog"
          >
            <button
              type="button"
              className="dialog-close"
              onClick={closeDialog}
              aria-label="Fechar"
            >
              <X size={20} />
            </button>

            <p className="eyebrow">
              {mode === "edit"
                ? "EDITAR CONVITE"
                : "NOVO CONVITE"}
            </p>

            <h2 id="dialog-title">
              {mode === "edit"
                ? "Atualizar convite"
                : "Quem vamos convidar?"}
            </h2>

            <p>
              {mode === "edit"
                ? "Altere o título, corrija nomes ou acrescente pessoas. Respostas já recebidas serão preservadas."
                : "Cadastre o título pesquisável e os nomes de quem receberá o mesmo convite."}
            </p>

            <form onSubmit={saveDialog}>
              <label htmlFor="group-title">
                Título do convite
              </label>

              <input
                id="group-title"
                required
                minLength={2}
                maxLength={100}
                placeholder="Ex.: Patrícia e família"
                value={title}
                onChange={(event) =>
                  setTitle(event.target.value)
                }
              />

              <div className={styles.membersHeading}>
                <strong>
                  Pessoas do convite ({people.length}/20)
                </strong>

                <button
                  type="button"
                  className={styles.addMember}
                  onClick={addPerson}
                  disabled={
                    people.length >= 20 || busy
                  }
                >
                  <Plus size={15} />
                  Adicionar pessoa
                </button>
              </div>

              <div className="invite-name-list">
                {people.map((person, index) => (
                  <div
                    className={styles.memberRow}
                    key={
                      person.id ??
                      `new-${index}`
                    }
                  >
                    <div className={styles.memberInput}>
                      <label
                        htmlFor={`member-${index}`}
                      >
                        Pessoa {index + 1}
                      </label>

                      <input
                        id={`member-${index}`}
                        required
                        maxLength={80}
                        value={person.name}
                        onChange={(event) =>
                          changeName(
                            index,
                            event.target.value
                          )
                        }
                      />

                      {person.answered && (
                        <small
                          className={styles.answered}
                        >
                          Resposta recebida · preservada
                        </small>
                      )}
                    </div>

                    <button
                      type="button"
                      className={styles.removeMember}
                      aria-label={
                        `Remover ${
                          person.name ||
                          `pessoa ${index + 1}`
                        }`
                      }
                      title={
                        person.answered
                          ? "Pessoa já respondeu; não pode ser removida"
                          : "Remover pessoa"
                      }
                      disabled={
                        busy ||
                        person.answered ||
                        people.length <= 1
                      }
                      onClick={() =>
                        removePerson(index)
                      }
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                ))}
              </div>

              {mode === "edit" && (
                <p
                  className={styles.preserveNotice}
                >
                  O link atual continuará válido.
                  Presenças e abadás confirmados
                  não serão alterados.
                </p>
              )}

              {dialogError && (
                <p
                  className="form-feedback error"
                  role="alert"
                >
                  {dialogError}
                </p>
              )}

              <button
                type="submit"
                className="btn btn-rose"
                disabled={busy}
              >
                {busy
                  ? "Salvando..."
                  : mode === "edit"
                    ? "Salvar alterações"
                    : "Criar e gerar link"}
              </button>
            </form>
          </section>
        </div>
      )}
    </main>
  );
}
