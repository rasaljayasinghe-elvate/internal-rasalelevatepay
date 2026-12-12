import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/auth";
import { databaseErrorMessage } from "@/lib/db";
import { buildEngineeringList, engineeringListToCsv, engineeringListToMarkdown } from "@/lib/engineering";

export async function GET(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const format = req.nextUrl.searchParams.get("format") === "csv" ? "csv" : "markdown";
  let groups;
  try {
    groups = await buildEngineeringList();
  } catch (err) {
    return NextResponse.json({ error: databaseErrorMessage(err) }, { status: 503 });
  }

  if (format === "csv") {
    return new NextResponse(engineeringListToCsv(groups), {
      headers: {
        "content-type": "text/csv",
        "content-disposition": 'attachment; filename="engineering-issues.csv"',
      },
    });
  }

  return new NextResponse(engineeringListToMarkdown(groups), {
    headers: {
      "content-type": "text/markdown",
      "content-disposition": 'attachment; filename="engineering-issues.md"',
    },
  });
}
