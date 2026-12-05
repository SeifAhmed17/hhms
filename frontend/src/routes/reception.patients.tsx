import { useNavigate } from "react-router-dom";
import { UserPlus } from "@/components/ui/icons";
import { PatientLookup } from "@/components/app/patient-lookup";
import { PageHeader } from "@/components/app/common";
import { buttonVariants } from "@/components/ui/button";
import { Link } from "react-router-dom";

export default function ReceptionPatientsPage() {
  const navigate = useNavigate();
  return (
    <>
      <PageHeader
        title="Patients"
        description="Search by name, phone number, or identity document to open a patient record."
        actions={
          <Link to="/reception/patients/new" className={buttonVariants()}>
            <UserPlus /> Register walk-in
          </Link>
        }
      />
      <PatientLookup onSelect={(patient) => navigate(`/reception/patients/${patient.id}`)} />
    </>
  );
}
