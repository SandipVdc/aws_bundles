// app/routes/app.test-action.jsx
import { json } from "@remix-run/node";
import { useSubmit, useActionData } from "@remix-run/react";
import { authenticate } from "../shopify.server";

export async function loader({ request }) {
  console.log("🟢 LOADER CALLED - Route file is loaded");
  await authenticate.admin(request);
  return json({ loaded: true });
}

export async function action({ request }) {
  console.log("🔥 ACTION CALLED - This should appear in terminal");
  console.log("🔥 Method:", request.method);
  console.log("🔥 URL:", request.url);

  const body = await request.formData();
  console.log("🔥 Body:", Object.fromEntries(body));

  return json({ success: true, method: request.method });
}

export default function TestAction() {
  const submit = useSubmit();
  const actionData = useActionData();

  const handleSubmit = () => {
    console.log("🎯 handleSubmit called");
    
    const formData = new FormData();
    formData.append("test", "hello from useSubmit");

    // CORRECT: Pass the FormData directly, not as an object
    submit(formData, { 
      method: "POST"
    });
    
    console.log("🎯 submit() called");
  };

  // Alternative: If you want to pass plain object
  const handleSubmitWithObject = () => {
    console.log("🎯 handleSubmitWithObject called");
    
    // Pass plain object directly
    submit(
      { test: "hello from useSubmit object" }, 
      { 
        method: "POST",
        encType: "application/json" // Important for JSON
      }
    );
  };

  return (
    <div style={{ padding: "20px" }}>
      <h1>Route Diagnostic Test</h1>

      {/* Button using useSubmit with FormData */}
      <button type="button" onClick={handleSubmit}>
        Submit with useSubmit (FormData)
      </button>

      <button 
        type="button" 
        onClick={handleSubmitWithObject}
        style={{ marginLeft: "10px" }}
      >
        Submit with useSubmit (Object)
      </button>

      <hr style={{ margin: "20px 0" }} />

      {/* Basic HTML form */}
      <form method="POST">
        <input name="test" defaultValue="hello from form" />
        <button type="submit">Submit Basic Form</button>
      </form>

      {/* Show action data */}
      {actionData && (
        <div style={{ marginTop: "20px", padding: "10px", background: "#e6f3ff" }}>
          <h3>Action Result:</h3>
          <pre>{JSON.stringify(actionData, null, 2)}</pre>
        </div>
      )}
    </div>
  );
}