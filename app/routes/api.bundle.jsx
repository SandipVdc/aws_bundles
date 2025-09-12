import { json } from "@remix-run/node";
import prisma from "../db.server.js";

export async function action({ request }) {
  const formData = await request.formData();
  const bundleId = formData.get("bundleId");

  if (request.method.toLowerCase() === "delete") {
    try {
      // Delete the bundle from the database
      await prisma.bundle.delete({
        where: {
          id: parseInt(bundleId)
        }
      });

      return json({ success: true, message: "Bundle deleted successfully" });
    } catch (error) {
      console.error("Error deleting bundle:", error);
      return json({ success: false, message: "Failed to delete bundle" }, { status: 500 });
    }
  }

  return json({ success: false, message: "Method not allowed" }, { status: 405 });
} 