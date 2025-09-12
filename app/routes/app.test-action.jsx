// app/routes/test-action.jsx
import { json } from "@remix-run/node";
import { useSubmit, useActionData } from "@remix-run/react";
import { authenticate } from "../shopify.server";

export async function loader({ request }) {
  console.log("🟢 LOADER CALLED - Route file is loaded");
  await authenticate.admin(request); // Add this line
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

    // Explicitly specify the current route
    submit({formData}, { 
      method: "POST",
      action: "/app/test-action"  // Add this line
    });
    
    console.log("🎯 submit() called");
  };

  return (
    <div>
      <h1>Route Diagnostic Test</h1>

      {/* Button using useSubmit */}
      <button type="button" onClick={handleSubmit}>
        Submit with useSubmit
      </button>

      <hr className="my-4" />

      {/* Basic HTML form */}
      <form method="POST">
        <input name="test" value="hello from form" readOnly />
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