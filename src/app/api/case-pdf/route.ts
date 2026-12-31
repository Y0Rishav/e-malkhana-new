import { z } from "zod";
import { apiError, handleApiError } from "@/lib/api-response";
import { extractClientIp, writeAuditLog } from "@/lib/audit";
import { assertCanAccessCase, requireApiAuth } from "@/lib/authz";
import { formatEnumLabel, formatISTDate, formatISTDateTime } from "@/lib/constants";
import { prisma } from "@/lib/db";
import { escapeHtml } from "@/lib/html-escape";

export async function GET(request: Request) {
  try {
    const user = await requireApiAuth();
    const { searchParams } = new URL(request.url);
    const caseId = searchParams.get("caseId")?.trim() || "";

    if (!z.string().uuid().safeParse(caseId).success) {
      return apiError("Valid caseId query parameter is required", 400, "INVALID_CASE_ID");
    }

    const caseRecord = await assertCanAccessCase(user, caseId);

    const properties = await prisma.property.findMany({
      where: { caseId: caseRecord.id },
      orderBy: [{ createdAt: "asc" }],
      include: {
        currentOfficer: { select: { fullName: true, officerId: true } },
        custodyLogs: {
          orderBy: [{ movementTimestamp: "desc" }, { createdAt: "desc" }],
          take: 1,
        },
        disposal: true,
      },
    });

    await writeAuditLog({
      actorUserId: user.id,
      actorRole: user.role,
      action: "CASE_REPORT_VIEW",
      resourceType: "CASE",
      resourceId: caseRecord.id,
      ipAddress: extractClientIp(request.headers),
      userAgent: request.headers.get("user-agent"),
      metadata: { caseNumber: caseRecord.caseNumber },
    });

    const propertyRowsHtml =
      properties.length === 0
        ? `<tr><td colspan="6" style="text-align:center;color:#475569;padding:14px;">No property exhibits attached to this case.</td></tr>`
        : properties
            .map((p, idx) => {
              return `<tr>
                <td>${idx + 1}</td>
                <td class="mono"><strong>${escapeHtml(p.propertyTag)}</strong><br/><span class="muted">${escapeHtml(formatEnumLabel(p.propertyType))}</span></td>
                <td><strong>${escapeHtml(p.natureOfProperty)}</strong><br/><span class="muted">${escapeHtml(p.category)} • ${escapeHtml(String(p.quantity))} ${escapeHtml(p.units)}</span></td>
                <td>${escapeHtml(formatISTDate(p.seizureDate))}<br/><span class="muted">${escapeHtml(p.storageLocation)}</span></td>
                <td>${escapeHtml(p.currentOfficer.fullName)}<br/><span class="mono muted">${escapeHtml(p.currentOfficer.officerId)}</span></td>
                <td><strong>${escapeHtml(formatEnumLabel(p.status))}</strong></td>
              </tr>`;
            })
            .join("\n");

    const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Case Dossier ${escapeHtml(caseRecord.caseNumber)} | e-Malkhana Jharkhand</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; color: #0f172a; margin: 24px; line-height: 1.45; }
    .tricolor { height: 6px; display: flex; margin-bottom: 14px; border: 1px solid #cbd5e1; }
    .tricolor > div:nth-child(1) { flex: 1; background: #ff9933; }
    .tricolor > div:nth-child(2) { flex: 1; background: #ffffff; }
    .tricolor > div:nth-child(3) { flex: 1; background: #138808; }
    .header { border-bottom: 2px solid #1e3a8a; padding-bottom: 10px; margin-bottom: 18px; display: flex; justify-content: space-between; align-items: flex-end; }
    h1 { margin: 0; font-size: 20px; color: #0f1f4b; }
    h2 { font-size: 14px; text-transform: uppercase; letter-spacing: 0.04em; color: #1e3a8a; border-bottom: 1px solid #cbd5e1; padding-bottom: 4px; margin-top: 20px; }
    .meta-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 10px 24px; font-size: 13px; }
    .label { font-weight: 600; color: #475569; font-size: 11px; text-transform: uppercase; }
    .mono { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; }
    .muted { color: #475569; font-size: 11px; }
    table { width: 100%; border-collapse: collapse; margin-top: 10px; font-size: 12px; }
    th, td { border: 1px solid #cbd5e1; padding: 8px; text-align: left; vertical-align: top; }
    th { background: #eff3f8; color: #0f1f4b; font-weight: 700; }
    .footer { margin-top: 28px; padding-top: 10px; border-top: 1px solid #cbd5e1; font-size: 11px; color: #475569; display: flex; justify-content: space-between; }
    @media print { .no-print { display: none; } body { margin: 10mm; } }
  </style>
</head>
<body>
  <div class="tricolor"><div></div><div></div><div></div></div>
  <div class="header">
    <div>
      <div style="font-size:11px;font-weight:700;color:#1e3a8a;text-transform:uppercase;">Government of Jharkhand • Jharkhand Police • e-Malkhana</div>
      <h1>Official Case &amp; Seized Property Dossier: ${escapeHtml(caseRecord.caseNumber)}</h1>
    </div>
    <div style="text-align:right;font-size:12px;">
      <div><strong>Status:</strong> ${escapeHtml(formatEnumLabel(caseRecord.status))}</div>
      <div class="muted">Generated: ${escapeHtml(formatISTDateTime(new Date()))} IST</div>
    </div>
  </div>

  <p class="no-print" style="background:#eff6ff;border:1px solid #bfdbfe;padding:8px 12px;font-size:12px;border-radius:4px;">
    Use your browser Print dialog (<strong>Ctrl+P / Cmd+P</strong>) and choose <em>Save as PDF</em> for court filing.
  </p>

  <h2>1. Police Station &amp; FIR Particulars</h2>
  <div class="meta-grid">
    <div><div class="label">Police Station</div><div>${escapeHtml(caseRecord.policeStation.name)} (${escapeHtml(caseRecord.policeStation.district)})</div></div>
    <div><div class="label">Sarkari Station Code</div><div class="mono">${escapeHtml(caseRecord.policeStation.sarkariId)}</div></div>
    <div><div class="label">Case / Crime Number</div><div class="mono"><strong>${escapeHtml(caseRecord.caseNumber)}</strong> (FIR Date: ${escapeHtml(formatISTDate(caseRecord.firDate))})</div></div>
    <div><div class="label">Crime Classification</div><div>${escapeHtml(formatEnumLabel(caseRecord.crimeType))}</div></div>
    <div><div class="label">Investigating Officer</div><div>${escapeHtml(caseRecord.investigatingOfficerName)} (<span class="mono">${escapeHtml(caseRecord.investigatingOfficerId)}</span>)</div></div>
    <div><div class="label">Reporting Officer</div><div>${escapeHtml(caseRecord.reportingOfficer.fullName)} (<span class="mono">${escapeHtml(caseRecord.reportingOfficer.officerId)}</span>)</div></div>
    <div><div class="label">Acts &amp; Laws</div><div class="mono">${escapeHtml(caseRecord.actAndLaw.join(", "))}</div></div>
    <div><div class="label">Legal Sections</div><div class="mono">${escapeHtml(caseRecord.section.join(", "))}</div></div>
  </div>

  <h2>2. Attached Malkhana Property Exhibits (${properties.length})</h2>
  <table>
    <thead>
      <tr>
        <th>#</th>
        <th>Property Tag</th>
        <th>Exhibit Particulars</th>
        <th>Seizure &amp; Location</th>
        <th>Current Custodian</th>
        <th>Status</th>
      </tr>
    </thead>
    <tbody>
      ${propertyRowsHtml}
    </tbody>
  </table>

  <div class="footer">
    <span>Verified by: ${escapeHtml(user.fullName)} (${escapeHtml(user.officerId)})</span>
    <span>e-Malkhana Digital Register • Ramgarh Police</span>
  </div>
</body>
</html>`;

    return new Response(html, {
      status: 200,
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "X-Content-Type-Options": "nosniff",
        "X-Frame-Options": "DENY",
        "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none';",
        "Cache-Control": "private, no-store",
      },
    });
  } catch (err) {
    return handleApiError(err, { route: "GET /api/case-pdf" });
  }
}
