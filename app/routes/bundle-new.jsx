// app/routes/bundle.new.jsx
import { useParams } from "@remix-run/react";
import BundleForm from "../components/BundleForm";

export default function NewBundle() {
  const { title } = useParams();
  return <BundleForm isEdit={false} initialTitle={title} />;
}
