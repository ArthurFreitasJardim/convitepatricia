
import { NextResponse } from "next/server";
import {
  correctOrigin,
  isAdmin,
} from "@/lib/admin-session";
import {
  deleteInvitation,
  editInvitation,
} from "@/lib/supabase";
import { normalizeSearch } from "@/lib/types";

const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type Context = {
  params: Promise<{ id: string }>;
};

export async function PUT(
  request: Request,
  { params }: Context
) {
  if (!correctOrigin(request)) {
    return NextResponse.json(
      { error: "Origem inválida." },
      { status: 403 }
    );
  }

  if (!(await isAdmin())) {
    return NextResponse.json(
      { error: "Acesso não autorizado." },
      { status: 401 }
    );
  }

  const { id } = await params;

  if (!uuidPattern.test(id)) {
    return NextResponse.json(
      { error: "ID do convite inválido." },
      { status: 400 }
    );
  }

  const body = await request.json().catch(() => null);

  const title =
    typeof body?.title === "string"
      ? body.title.trim()
      : "";

  const people: unknown = body?.people;

  if (
    title.length < 2 ||
    title.length > 100 ||
    normalizeSearch(title).length < 2 ||
    !Array.isArray(people) ||
    people.length < 1 ||
    people.length > 20 ||
    people.some(
      (person) =>
        !person ||
        typeof person !== "object" ||
        (
          person.id !== null &&
          (
            typeof person.id !== "string" ||
            !uuidPattern.test(person.id)
          )
        ) ||
        typeof person.name !== "string" ||
        person.name.trim().length < 1 ||
        person.name.trim().length > 80
    )
  ) {
    return NextResponse.json(
      {
        error:
          "Informe um título válido e entre 1 e 20 pessoas.",
      },
      { status: 400 }
    );
  }

  const ids = people
    .map((person: { id: string | null }) => person.id)
    .filter(Boolean);

  if (new Set(ids).size !== ids.length) {
    return NextResponse.json(
      {
        error:
          "Uma pessoa foi informada mais de uma vez.",
      },
      { status: 400 }
    );
  }

  try {
    await editInvitation(
      id,
      title,
      people.map(
        (person: { id: string | null; name: string }) => ({
          id: person.id,
          name: person.name.trim(),
        })
      )
    );

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Editar convite:", error);

    const message =
      error instanceof Error
        ? error.message
        : "Não foi possível editar.";

    return NextResponse.json(
      {
        error: message.includes(
          "function public.edit_invitation"
        )
          ? "Execute a migração 003 no Supabase."
          : message,
      },
      { status: 400 }
    );
  }
}

export async function DELETE(
  request: Request,
  { params }: Context
) {
  if (!correctOrigin(request)) {
    return NextResponse.json(
      { error: "Origem inválida." },
      { status: 403 }
    );
  }

  if (!(await isAdmin())) {
    return NextResponse.json(
      { error: "Acesso não autorizado." },
      { status: 401 }
    );
  }

  const { id } = await params;

  if (!uuidPattern.test(id)) {
    return NextResponse.json(
      { error: "ID inválido." },
      { status: 400 }
    );
  }

  try {
    await deleteInvitation(id);

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Excluir convite:", error);

    return NextResponse.json(
      {
        error:
          "Não foi possível excluir. Convites com respostas não podem ser excluídos.",
      },
      { status: 409 }
    );
  }
}
