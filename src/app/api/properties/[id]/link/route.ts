import { z } from "zod";
import { apiError, apiOk, handleApiError } from "@/lib/api-response";
import { extractClientIp, writeAuditLog } from "@/lib/audit";
import {
  assertCanAccessCase,
  assertCanAccessProperty,
  assertCanLinkProperty,
  requireApiAuth,
} from "@/lib/authz";
import { prisma } from "@/lib/db";

const linkSchema = z.object({
  caseId: z.string().uuid("Valid Case ID is required"),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireApiAuth();
    const { id } = await context.params;
    if (!z.string().uuid().safeParse(id).success) {
      return apiError("Valid Property ID is required", 400, "INVALID_PROPERTY_ID");
    }
    const body = await request.json().catch(() => null);
    const parsed = linkSchema.parse(body);

    const [property, targetCase] = await Promise.all([
      assertCanAccessProperty(user, id),
      assertCanAccessCase(user, parsed.caseId),
    ]);

    assertCanLinkProperty(user, property);

    if (targetCase.status === "DISPOSED") {
      return apiError("Cannot link property to an already disposed case", 400, "CASE_DISPOSED");
    }

    const updated = await prisma.$transaction(async (tx) => {
      return tx.property.update({
        where: { id: property.id },
        data: {
          caseId: targetCase.id,
          propertyType: property.propertyType === "UNCLAIMED" ? "CASE_RELATED" : property.propertyType,
        },
      });
    });

    await writeAuditLog({
      actorUserId: user.id,
      actorRole: user.role,
      action: "PROPERTY_LINK_CASE",
      resourceType: "PROPERTY",
      resourceId: property.id,
      ipAddress: extractClientIp(request.headers),
      userAgent: request.headers.get("user-agent"),
      metadata: {
        propertyTag: property.propertyTag,
        linkedCaseId: targetCase.id,
        linkedCaseNumber: targetCase.caseNumber,
      },
    });

    return apiOk(updated, `Property ${property.propertyTag} linked to Case ${targetCase.caseNumber}`);
  } catch (err) {
    return handleApiError(err, { route: "PATCH /api/properties/[id]/link" });
  }
}
