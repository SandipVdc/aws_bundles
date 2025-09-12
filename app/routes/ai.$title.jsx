// app/routes/bundles.$title.jsx
import { useEffect, useState } from "react";
import { json, redirect } from "@remix-run/node";
import { useNavigate, useLoaderData, useActionData, useSubmit, Form } from "@remix-run/react";
import shopify from "../shopify.server";
import prisma from "../db.server";
import {
  Page,
  Layout,
  TextField,
  Card,
  Button,
  BlockStack,
  Banner,
  Select,
} from "@shopify/polaris";

// ----- LOADER -----
export async function loader({ request, params }) {
  try {
    const authResult = await shopify.authenticate.admin(request);
    
    if (!authResult?.admin || !authResult.session) {
      throw new Response("Authentication failed", { status: 401 });
    }
     console.log("Available Prisma models:", prisma);
    const { title } = params;
    console.log('title==>',title);

    // If editing, fetch existing bundle data
    let existingBundle = null;
    if (title && title !== "new") {
      const decodedTitle = decodeURIComponent(title)
      ;
      existingBundle = await prisma.bundleStatic.findFirst({
        where: { title: decodedTitle }
      });
    }

    return json({
      existingBundle,
      isEdit: title && title !== "new",
    });

  } catch (error) {
    console.error("Loader error:", error);
    
    if (error instanceof Response) {
      throw error;
    }
    
    if (error.message?.includes('session') || error.message?.includes('authenticate')) {
      throw new Response("Authentication required", { status: 401 });
    }
    
    throw new Response("Internal server error", { status: 500 });
  }
}

// ----- ACTION -----
export async function action({ request, params }) {
  try {
    const authResult = await shopify.authenticate.admin(request);
    
    if (!authResult?.admin || !authResult.session) {
      return json({ error: "Authentication failed" }, { status: 401 });
    }

    const formData = await request.formData();
    const isNew = params.title === "new";

    // Extract form data
    const title = formData.get("title");
    const subtitle = formData.get("subtitle") || "";
    const status = formData.get("status") || "Active";
    const startDate = formData.get("startDate") ? new Date(formData.get("startDate")) : null;
    const endDate = formData.get("endDate") ? new Date(formData.get("endDate")) : null;
    const percentSavings = formData.get("percentSavings") ? parseFloat(formData.get("percentSavings")) : null;

    // Validate required fields
    if (!title || title.trim() === "") {
      return json({ error: "Title is required" }, { status: 400 });
    }

    // Database operations
    if (isNew) {
      // Check if bundle with same title already exists
      const existingBundle = await prisma.bundleStatic.findFirst({
        where: { title: title.trim() }
      });
      
      if (existingBundle) {
        return json({ error: "A bundle with this title already exists" }, { status: 400 });
      }

      await prisma.bundleStatic.create({
        data: {
          title: title.trim(),
          subtitle,
          status,
          startDate,
          endDate,
          bundleType: "static",
          percentSavings,
        },
      });
    } else {
      const decodedTitle = decodeURIComponent(params.title);
      const existing = await prisma.bundleStatic.findFirst({
        where: { title: decodedTitle },
      });

      if (!existing) {
        return json({ error: "Bundle not found" }, { status: 404 });
      }

      await prisma.bundleStatic.update({
        where: { id: existing.id },
        data: {
          title: title.trim(),
          subtitle,
          status,
          startDate,
          endDate,
          percentSavings,
        },
      });
    }

    return redirect("/al");

  } catch (error) {
    console.error("Action error:", error);
    
    if (error instanceof Response) {
      return error;
    }
    
    if (error.message?.includes('session') || error.message?.includes('authenticate')) {
      return json({ error: "Authentication failed. Please refresh and try again." }, { status: 401 });
    }
    
    if (error.code === 'P2002') {
      return json({ error: "A bundle with this title already exists" }, { status: 400 });
    }
    
    if (error.code === 'P2025') {
      return json({ error: "Bundle not found" }, { status: 404 });
    }
    
    return json({ error: "An unexpected error occurred. Please try again." }, { status: 500 });
  }
}

// ----- UI COMPONENT -----
export default function BundlePage() {
  const { existingBundle, isEdit } = useLoaderData();
  const actionData = useActionData();
  const navigate = useNavigate();
  const submit = useSubmit();

  // Form state
  const [formTitle, setFormTitle] = useState(existingBundle?.title || "");
  const [subtitle, setSubtitle] = useState(existingBundle?.subtitle || "");
  const [status, setStatus] = useState(existingBundle?.status || "Active");
  const [startDate, setStartDate] = useState(
    existingBundle?.startDate ? existingBundle.startDate.split("T")[0] : ""
  );
  const [endDate, setEndDate] = useState(
    existingBundle?.endDate ? existingBundle.endDate.split("T")[0] : ""
  );
  const [percentSavings, setPercentSavings] = useState(
    existingBundle?.percentSavings?.toString() || ""
  );

  // UI state
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formErrors, setFormErrors] = useState({});

  // Status options
  const statusOptions = [
    { label: "Active", value: "Active" },
    { label: "Inactive", value: "Inactive" },
    { label: "Draft", value: "Draft" },
  ];

  // Validation
  const validateForm = () => {
    const errors = {};
    
    if (!formTitle.trim()) {
      errors.title = "Title is required";
    }
    
    if (percentSavings && (isNaN(percentSavings) || percentSavings < 0 || percentSavings > 100)) {
      errors.percentSavings = "Percent savings must be between 0 and 100";
    }
    
    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  // Handle form submission
  const handleSubmit = () => {
    if (!validateForm()) {
      return;
    }

    setIsSubmitting(true);
    
    const formData = new FormData();
    formData.append("title", formTitle);
    formData.append("subtitle", subtitle);
    formData.append("status", status);
    formData.append("startDate", startDate);
    formData.append("endDate", endDate);
    formData.append("percentSavings", percentSavings);
    
    submit(formData, { method: "post" });
  };

  // Reset submitting state when action data changes
  useEffect(() => {
    if (actionData) {
      setIsSubmitting(false);
    }
  }, [actionData]);

  return (
    <Page
      fullWidth
      backAction={{ 
        content: "Back", 
        onAction: () => navigate("/bundles") 
      }}
      title={isEdit ? `Edit Bundle: ${formTitle}` : "Create New Bundle"}
      primaryAction={{
        content: isEdit ? "Update Bundle" : "Create Bundle",
        onAction: handleSubmit,
        loading: isSubmitting,
      }}
    >
      <Layout>
        <Layout.Section>
          <BlockStack gap="400">
            {/* Error Banner */}
            {actionData?.error && (
              <Banner status="critical">
                <p>{actionData.error}</p>
              </Banner>
            )}

            {/* Bundle Info Card */}
            <Card title="Bundle Information" padding="400">
              <BlockStack gap="400">
                <TextField
                  label="Title"
                  value={formTitle}
                  onChange={(value) => {
                    setFormTitle(value);
                    if (formErrors.title) {
                      const newErrors = { ...formErrors };
                      delete newErrors.title;
                      setFormErrors(newErrors);
                    }
                  }}
                  error={formErrors.title}
                  required
                />
                
                <TextField
                  label="Subtitle"
                  value={subtitle}
                  onChange={setSubtitle}
                />

                <Select
                  label="Status"
                  options={statusOptions}
                  value={status}
                  onChange={setStatus}
                />
                
                <TextField
                  label="Start Date"
                  type="date"
                  value={startDate}
                  onChange={setStartDate}
                />
                
                <TextField
                  label="End Date"
                  type="date"
                  value={endDate}
                  onChange={setEndDate}
                />
                
                <TextField
                  label="Percent Savings"
                  type="number"
                  value={percentSavings}
                  onChange={(value) => {
                    setPercentSavings(value);
                    if (formErrors.percentSavings) {
                      const newErrors = { ...formErrors };
                      delete newErrors.percentSavings;
                      setFormErrors(newErrors);
                    }
                  }}
                  error={formErrors.percentSavings}
                  suffix="%"
                  min="0"
                  max="100"
                />
              </BlockStack>
            </Card>
          </BlockStack>
        </Layout.Section>
      </Layout>
    </Page>
  );
}