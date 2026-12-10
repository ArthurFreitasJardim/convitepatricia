
import { NextResponse } from "next/server";
import { correctOrigin } from "@/lib/admin-session";
import {
  getInvitation,
  saveGuestAnswers,
} from "@/lib/supabase";
import { isModel, isSize } from "@/data/site";
import type { GuestAnswer } from "@/lib/types";

type Context = {
  params: Promise<{ codigo: string }>;
};

export async function POST(
  request: Request,
  { params }: Context
) {
  if (!correctOrigin(request)) {
    return NextResponse.json(
      { error: "Origem inválida." },
      { status: 403 }
    );
  }

  const { codigo } = await params;

  if (!/^[a-f0-9]{40}$/.test(codigo)) {
    return NextResponse.json(
      { error: "Convite inválido." },
      { status: 404 }
    );
  }

  const body = await request.json().catch(() => null);
  const entries: unknown = body?.responses;

  if (
    !Array.isArray(entries) ||
    entries.length < 1 ||
    entries.length > 20
  ) {
    return NextResponse.json(
      { error: "Respostas inválidas." },
      { status: 400 }
    );
  }

  try {
    const invitation = await getInvitation(codigo);

    if (!invitation) {
      return NextResponse.json(
        { error: "Convite não encontrado." },
        { status: 404 }
      );
    }

    if (invitation.people.length !== entries.length) {
      return NextResponse.json(
        {
          error:
            "Responda por todas as pessoas pendentes.",
        },
        { status: 400 }
      );
    }

    const original = new Map(
      invitation.people.map((person) => [
        person.id,
        person,
      ])
    );

    const seen = new Set<string>();
    const responses: GuestAnswer[] = [];

    for (const entry of entries) {
      if (
        !entry ||
        typeof entry !== "object" ||
        typeof entry.id !== "string" ||
        !original.has(entry.id) ||
        seen.has(entry.id)
      ) {
        return NextResponse.json(
          { error: "Pessoa inválida ou duplicada." },
          { status: 400 }
        );
      }

      seen.add(entry.id);

      let next: GuestAnswer;

      if (entry.attendance === "no") {
        next = {
          id: entry.id,
          attendance: "no",
          model: null,
          size: null,
        };
      } else if (
        entry.attendance === "yes" &&
        isModel(entry.model) &&
        isSize(entry.model, entry.size)
      ) {
        next = {
          id: entry.id,
          attendance: "yes",
          model: entry.model,
          size: entry.size,
        };
      } else {
        return NextResponse.json(
          {
            error:
              "Defina presença, modelo e tamanho de cada pessoa.",
          },
          { status: 400 }
        );
      }

      const person = original.get(entry.id)!;

      if (
        person.attendance !== "pending" &&
        (
          next.attendance !== person.attendance ||
          next.model !== person.model ||
          next.size !== person.size
        )
      ) {
        return NextResponse.json(
          {
            error:
              "Esta resposta já foi registrada e não pode ser alterada.",
          },
          { status: 409 }
        );
      }

      responses.push(next);
    }

    await saveGuestAnswers(codigo, responses);

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Salvar RSVP:", error);

    return NextResponse.json(
      {
        error:
          "Não foi possível salvar. Confira se a resposta já foi registrada.",
      },
      { status: 409 }
    );
  }
}
