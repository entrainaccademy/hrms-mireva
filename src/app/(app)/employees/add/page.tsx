"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Camera, Copy, Eye, EyeOff, Loader2, Plus, Send, Trash2, UserRound } from "lucide-react";
import { toast } from "sonner";
import { apiFetch, ApiError } from "@/lib/api";
import { useApi } from "@/lib/use-api";
import type { Department, Designation, Employee, EmployeeInvite, PreviousExperience, SalaryComponent, Shift } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger } from "@/components/ui/select";

const inviteInitialForm = { firstName: "", lastName: "", email: "", phone: "" };

const initialForm = {
  firstName: "",
  lastName: "",
  email: "",
  phone: "",
  address: "",
  city: "",
  state: "",
  pincode: "",
  dateOfBirth: "",
  gender: "",
  aadhaarNumber: "",
  panNumber: "",
  photoUrl: "",
  salary: "",
  joiningDate: "",
  designation: "",
  department: "",
  shift: "",
  employmentType: "full_time",
  password: "",
};

const sections = [
  { id: "basic", label: "Basic information" },
  { id: "address", label: "Address" },
  { id: "employment", label: "Employment" },
  { id: "experience", label: "Previous experience" },
] as const;

type SectionId = (typeof sections)[number]["id"];

const formatShiftTime = (value: string) => new Date(`2000-01-01T${value}:00`).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", hour12: true });

export default function AddEmployeePage() {
  const [mode, setMode] = useState<"direct" | "invite">("direct");

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-3">
        <Button variant="ghost" size="icon" nativeButton={false} render={<Link href="/employees" aria-label="Back to employees" />}><ArrowLeft /></Button>
        <h1 className="text-2xl font-semibold tracking-tight">Add employee</h1>
      </div>

      <div role="tablist" aria-label="Add employee method" className="flex w-fit gap-1 rounded-lg border bg-card p-1">
        <button type="button" role="tab" aria-selected={mode === "direct"} onClick={() => setMode("direct")} className={`rounded-md px-4 py-2 text-sm font-medium transition-colors ${mode === "direct" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-accent"}`}>Fill in now</button>
        <button type="button" role="tab" aria-selected={mode === "invite"} onClick={() => setMode("invite")} className={`rounded-md px-4 py-2 text-sm font-medium transition-colors ${mode === "invite" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-accent"}`}>Send onboarding link</button>
      </div>

      {mode === "direct" ? <DirectEmployeeForm /> : <InviteEmployeeForm />}
    </div>
  );
}

function InviteEmployeeForm() {
  const [form, setForm] = useState(inviteInitialForm);
  const [submitting, setSubmitting] = useState(false);
  const [invite, setInvite] = useState<EmployeeInvite | null>(null);

  function update<K extends keyof typeof form>(key: K, value: (typeof form)[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    try {
      const result = await apiFetch<{ invite: EmployeeInvite }>("/employee-invites", {
        method: "POST",
        body: JSON.stringify({ ...form, lastName: form.lastName || undefined, phone: form.phone || undefined }),
      });
      setInvite(result.invite);
      toast.success("Onboarding link created");
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Could not create the invite");
    } finally {
      setSubmitting(false);
    }
  }

  const link = invite?.token && typeof window !== "undefined" ? `${window.location.origin}/onboard/${invite.token}` : "";

  if (invite) {
    return (
      <div className="max-w-xl rounded-xl border bg-card p-6 shadow-sm">
        <p className="font-semibold">Onboarding link ready for {invite.firstName}</p>
        <p className="mt-1 text-sm text-muted-foreground">Share this link with them. It lets them fill in their own details, expires in 7 days, and works once. You&apos;ll review what they submit before the employee record is created.</p>
        <div className="mt-4 flex flex-wrap items-center gap-2 rounded-lg border bg-muted/40 p-3">
          <code className="min-w-0 flex-1 truncate text-sm">{link}</code>
          <Button type="button" size="sm" variant="outline" onClick={() => { navigator.clipboard.writeText(link); toast.success("Link copied"); }}><Copy className="size-4" /> Copy</Button>
        </div>
        <div className="mt-5 flex flex-wrap gap-3">
          <Button variant="outline" onClick={() => { setInvite(null); setForm(inviteInitialForm); }}>Send another</Button>
          <Button variant="outline" nativeButton={false} render={<Link href="/employees/invites" />}>Go to onboarding invites</Button>
          <Button variant="ghost" nativeButton={false} render={<Link href="/employees" />}>Back to employees</Button>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="max-w-xl rounded-xl border bg-card p-6 shadow-sm">
      <p className="mb-5 text-sm text-muted-foreground">Create a minimal record and send the new hire a link. They fill in their own personal details; you&apos;ll set their role, department and login before the record goes live.</p>
      <div className="grid gap-4 sm:grid-cols-2 [&_input]:h-9">
        <div className="flex flex-col gap-2"><Label htmlFor="inviteFirstName">First name *</Label><Input id="inviteFirstName" required value={form.firstName} onChange={(event) => update("firstName", event.target.value)} /></div>
        <div className="flex flex-col gap-2"><Label htmlFor="inviteLastName">Last name</Label><Input id="inviteLastName" value={form.lastName} onChange={(event) => update("lastName", event.target.value)} /></div>
        <div className="flex flex-col gap-2 sm:col-span-2"><Label htmlFor="inviteEmail">Email *</Label><Input id="inviteEmail" type="email" required autoComplete="email" value={form.email} onChange={(event) => update("email", event.target.value)} /></div>
        <div className="flex flex-col gap-2 sm:col-span-2"><Label htmlFor="invitePhone">Phone (optional)</Label><Input id="invitePhone" type="tel" inputMode="numeric" pattern="\d{10}" title="Phone number must be 10 digits" maxLength={10} value={form.phone} onChange={(event) => update("phone", event.target.value.replace(/\D/g, "").slice(0, 10))} /></div>
      </div>
      <div className="mt-6 flex justify-between gap-3">
        <Button type="button" variant="outline" nativeButton={false} render={<Link href="/employees" />}>Cancel</Button>
        <Button type="submit" disabled={submitting}>{submitting ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />} Create onboarding link</Button>
      </div>
    </form>
  );
}

function DirectEmployeeForm() {
  const router = useRouter();
  const [form, setForm] = useState(initialForm);
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [activeSection, setActiveSection] = useState<SectionId>("basic");
  const [previousExperience, setPreviousExperience] = useState<PreviousExperience[]>([]);
  const { data: designationsData } = useApi<{ designations: Designation[] }>("/designations");
  const { data: departmentsData } = useApi<{ departments: Department[] }>("/departments");
  const { data: shiftsData } = useApi<{ shifts: Shift[] }>("/shifts?includeInactive=true");
  const { data: salaryComponentsData } = useApi<{ salaryComponents: SalaryComponent[] }>("/payroll/components");
  const basicPayComponent = salaryComponentsData?.salaryComponents.find((item) => item.category === "earning" && item.name === "Basic Pay");

  function selectPhoto(file?: File) {
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 1024 * 1024) {
      toast.error("Choose a JPG, PNG, or WebP photo under 1 MB");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") update("photoUrl", reader.result);
    };
    reader.onerror = () => toast.error("Could not read the photo");
    reader.readAsDataURL(file);
  }

  function update<K extends keyof typeof form>(key: K, value: (typeof form)[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  const allDesignations = designationsData?.designations ?? [];
  const departments = departmentsData?.departments ?? [];
  const shifts = shiftsData?.shifts ?? [];
  const designations = allDesignations.filter((item) => !item.department || !form.department || (typeof item.department === "object" ? item.department._id : item.department) === form.department);

  function validateSection(section: SectionId) {
    const fieldIds = section === "basic" ? ["firstName", "email", "phone", "aadhaarNumber", "panNumber", "salary", "password"] : section === "address" ? ["pincode"] : section === "employment" ? ["joiningDate"] : previousExperience.flatMap((_, index) => [`experience-company-${index}`, `experience-title-${index}`, `experience-start-${index}`, `experience-end-${index}`]);
    for (const id of fieldIds) {
      const field = document.getElementById(id) as HTMLInputElement | null;
      if (field && !field.checkValidity()) {
        setActiveSection(section);
        requestAnimationFrame(() => field.reportValidity());
        return false;
      }
    }
    return true;
  }

  function goNext() {
    if (!validateSection(activeSection)) return;
    setActiveSection(sections[sections.findIndex((section) => section.id === activeSection) + 1].id);
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    for (const section of sections) {
      if (!validateSection(section.id)) return;
    }
    setSubmitting(true);
    try {
      await apiFetch<{ employee: Employee }>("/employees", {
        method: "POST",
        body: JSON.stringify({
          ...form,
          salary: undefined,
          salaryStructure: form.salary && basicPayComponent ? [{ component: basicPayComponent._id, amount: Number(form.salary) }] : undefined,
          address: form.address || undefined,
          city: form.city || undefined,
          state: form.state || undefined,
          pincode: form.pincode || undefined,
          previousExperience: previousExperience.map((item) => ({ ...item, startDate: item.startDate || undefined, endDate: item.endDate || undefined, description: item.description || undefined })),
          dateOfBirth: form.dateOfBirth || undefined,
          gender: form.gender || undefined,
          designation: form.designation || undefined,
          department: form.department || undefined,
          shift: form.shift || undefined,
          employmentType: form.employmentType,
          password: form.password || undefined,
          aadhaarNumber: form.aadhaarNumber || undefined,
          panNumber: form.panNumber || undefined,
          photoUrl: form.photoUrl || undefined,
        }),
      });
      toast.success("Employee added");
      setForm(initialForm);
      setPreviousExperience([]);
      setActiveSection("basic");
      router.push("/employees");
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Failed to add employee");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="overflow-hidden rounded-xl border bg-card shadow-sm">
        <nav aria-label="Form sections" role="tablist" className="flex gap-5 overflow-x-auto border-b bg-card px-4 sm:px-6">
            {sections.map((section) => (
              <button key={section.id} id={`tab-${section.id}`} role="tab" aria-selected={activeSection === section.id} aria-controls={section.id} tabIndex={activeSection === section.id ? 0 : -1} type="button" onClick={() => setActiveSection(section.id)} onKeyDown={(event) => {
                if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
                event.preventDefault();
                const currentIndex = sections.findIndex((item) => item.id === section.id);
                const nextIndex = (currentIndex + (event.key === "ArrowRight" ? 1 : -1) + sections.length) % sections.length;
                const nextSection = sections[nextIndex].id;
                setActiveSection(nextSection);
                document.getElementById(`tab-${nextSection}`)?.focus();
              }} className={`shrink-0 border-b-2 px-2 py-3 text-base font-medium transition-colors ${activeSection === section.id ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-primary"}`}>
                {section.label}
              </button>
            ))}
        </nav>

        <form id="employee-create-form" onSubmit={handleSubmit} noValidate className="min-w-0">
          <div className="p-5 sm:p-6">
            <section id="basic" role="tabpanel" aria-labelledby="tab-basic" hidden={activeSection !== "basic"}>
              <div className="mb-5 flex flex-wrap items-center gap-4 rounded-xl bg-secondary p-4">
                <div className="flex size-20 shrink-0 items-center justify-center overflow-hidden rounded-full bg-card text-primary sm:size-24">
                  {form.photoUrl ? <Image src={form.photoUrl} alt="Employee photo preview" width={96} height={96} unoptimized className="size-full object-cover" /> : <UserRound className="size-10" />}
                </div>
                <div>
                  <p className="font-semibold">New employee</p>
                  <p className="text-sm text-muted-foreground">An employee ID will be generated when you save.</p>
                </div>
                <label htmlFor="employeePhoto" className="ml-auto inline-flex cursor-pointer items-center gap-2 rounded-lg border border-input bg-card px-4 py-2 text-sm font-medium text-primary hover:bg-accent focus-within:outline-2 focus-within:outline-ring">
                  <Camera className="size-4" /> {form.photoUrl ? "Change photo" : "Upload photo"}
                  <input id="employeePhoto" type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(event) => selectPhoto(event.target.files?.[0])} />
                </label>
                <span className="w-full text-xs text-muted-foreground sm:text-right">JPG, PNG or WebP · Max 1 MB</span>
              </div>
              <div className="grid gap-x-8 gap-y-4 sm:grid-cols-2 [&_input]:max-w-md [&_input]:h-9">
                <div className="flex flex-col gap-2"><Label htmlFor="firstName">First name *</Label><Input id="firstName" required value={form.firstName} onChange={(event) => update("firstName", event.target.value)} /></div>
                <div className="flex flex-col gap-2"><Label htmlFor="lastName">Last name (optional)</Label><Input id="lastName" value={form.lastName} onChange={(event) => update("lastName", event.target.value)} /></div>
                <div className="flex flex-col gap-2"><Label htmlFor="email">Email</Label><Input id="email" type="email" required autoComplete="email" value={form.email} onChange={(event) => update("email", event.target.value)} /></div>
                <div className="flex flex-col gap-2"><Label htmlFor="phone">Phone *</Label><Input id="phone" type="tel" required inputMode="numeric" pattern="\d{10}" title="Phone number must be 10 digits" maxLength={10} value={form.phone} onChange={(event) => update("phone", event.target.value.replace(/\D/g, "").slice(0, 10))} /></div>
                <div className="flex flex-col gap-2"><Label htmlFor="dateOfBirth">Date of birth</Label><Input id="dateOfBirth" type="date" value={form.dateOfBirth} onChange={(event) => update("dateOfBirth", event.target.value)} /></div>
                <div className="flex flex-col gap-2">
                  <Label htmlFor="gender">Gender</Label>
                  <Select value={form.gender || "unspecified"} onValueChange={(value) => update("gender", !value || value === "unspecified" ? "" : value)}>
                    <SelectTrigger id="gender"><span className="capitalize">{form.gender || "Not specified"}</span></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="unspecified">Not specified</SelectItem>
                      <SelectItem value="male">Male</SelectItem>
                      <SelectItem value="female">Female</SelectItem>
                      <SelectItem value="other">Other</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="flex flex-col gap-2"><Label htmlFor="aadhaarNumber">Aadhaar number</Label><Input id="aadhaarNumber" inputMode="numeric" maxLength={12} pattern="[0-9]{12}" title="Enter 12 digits" value={form.aadhaarNumber} onChange={(event) => update("aadhaarNumber", event.target.value)} /></div>
                <div className="flex flex-col gap-2"><Label htmlFor="panNumber">PAN card (optional)</Label><Input id="panNumber" maxLength={10} pattern="[A-Za-z]{5}[0-9]{4}[A-Za-z]" title="Enter a valid PAN number" value={form.panNumber} onChange={(event) => update("panNumber", event.target.value)} /></div>
                <div className="flex flex-col gap-2"><Label htmlFor="salary">Monthly basic salary</Label><Input id="salary" type="number" min={0} step="0.01" value={form.salary} onChange={(event) => update("salary", event.target.value)} /></div>
                <div className="flex max-w-md flex-col gap-2">
                  <Label htmlFor="password">Login password *</Label>
                  <div className="relative">
                    <Input id="password" type={showPassword ? "text" : "password"} required minLength={8} autoComplete="new-password" className="pr-12" value={form.password} onChange={(event) => update("password", event.target.value)} />
                    <button type="button" aria-label={showPassword ? "Hide password" : "Show password"} aria-pressed={showPassword} onClick={() => setShowPassword((value) => !value)} className="absolute inset-y-0 right-0 flex w-11 items-center justify-center rounded-r-lg text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring">
                      {showPassword ? <EyeOff className="size-5" /> : <Eye className="size-5" />}
                    </button>
                  </div>
                  <p className="text-xs text-muted-foreground">At least 8 characters. The employee will use this password to sign in.</p>
                </div>
              </div>
            </section>

            <section id="address" role="tabpanel" aria-labelledby="tab-address" hidden={activeSection !== "address"}>
              <p className="mb-5 text-sm text-muted-foreground">Optional. The employee can complete these details later.</p>
              <div className="grid gap-x-8 gap-y-4 sm:grid-cols-2 [&_input]:h-9 [&_input]:max-w-md">
                <div className="flex flex-col gap-2 sm:col-span-2"><Label htmlFor="addressLine">Street address</Label><Input id="addressLine" value={form.address} onChange={(event) => update("address", event.target.value)} /></div>
                <div className="flex flex-col gap-2"><Label htmlFor="city">City</Label><Input id="city" value={form.city} onChange={(event) => update("city", event.target.value)} /></div>
                <div className="flex flex-col gap-2"><Label htmlFor="state">State</Label><Input id="state" value={form.state} onChange={(event) => update("state", event.target.value)} /></div>
                <div className="flex flex-col gap-2"><Label htmlFor="pincode">PIN code</Label><Input id="pincode" inputMode="numeric" maxLength={6} pattern="[0-9]{6}" title="Enter a 6-digit PIN code" value={form.pincode} onChange={(event) => update("pincode", event.target.value)} /></div>
              </div>
            </section>

            <section id="employment" role="tabpanel" aria-labelledby="tab-employment" hidden={activeSection !== "employment"}>
              <div className="grid gap-x-8 gap-y-5 sm:grid-cols-2">
                <div className="flex flex-col gap-2"><Label htmlFor="joiningDate">Joining date</Label><Input id="joiningDate" type="date" required value={form.joiningDate} onChange={(event) => update("joiningDate", event.target.value)} /></div>
                <div className="flex flex-col gap-2">
                  <Label htmlFor="designation">Designation</Label>
                  <Select value={form.designation || "none"} onValueChange={(value) => update("designation", !value || value === "none" ? "" : value)}>
                    <SelectTrigger id="designation"><span className="truncate">{designations.find((item) => item._id === form.designation)?.title ?? "Unassigned"}</span></SelectTrigger>
                    <SelectContent><SelectItem value="none">Unassigned</SelectItem>{designations.map((item) => <SelectItem key={item._id} value={item._id}>{item.title}</SelectItem>)}</SelectContent>
                  </Select>
                  <p className="text-xs text-muted-foreground">The employee&apos;s role, e.g. Manager, HR, Barista, Staff, Server.</p>
                </div>
                <div className="flex flex-col gap-2">
                  <Label htmlFor="department">Department</Label>
                  <Select value={form.department || "none"} onValueChange={(value) => {
                    const next = !value || value === "none" ? "" : value;
                    setForm((current) => {
                      const stillValid = allDesignations.find((item) => item._id === current.designation && (!item.department || (typeof item.department === "object" ? item.department._id : item.department) === next));
                      return { ...current, department: next, designation: stillValid ? current.designation : "" };
                    });
                  }}>
                    <SelectTrigger id="department"><span className="truncate">{departments.find((item) => item._id === form.department)?.name ?? "Unassigned"}</span></SelectTrigger>
                    <SelectContent><SelectItem value="none">Unassigned</SelectItem>{departments.map((item) => <SelectItem key={item._id} value={item._id}>{item.name}</SelectItem>)}</SelectContent>
                  </Select>
                  <p className="text-xs text-muted-foreground">The team the employee belongs to, e.g. Sales, Kitchen, Finance.</p>
                </div>
                <div className="flex flex-col gap-2">
                  <Label htmlFor="shift">Shift</Label>
                  <Select value={form.shift || "none"} onValueChange={(value) => update("shift", !value || value === "none" ? "" : value)}>
                    <SelectTrigger id="shift"><span className="truncate">{shifts.find((item) => item._id === form.shift)?.name ?? "Unassigned"}</span></SelectTrigger>
                    <SelectContent><SelectItem value="none">Unassigned</SelectItem>{shifts.map((item) => <SelectItem key={item._id} value={item._id}>{item.name} ({formatShiftTime(item.startTime)} – {formatShiftTime(item.endTime)})</SelectItem>)}</SelectContent>
                  </Select>
                  <p className="text-xs text-muted-foreground">Decides the check-in time that counts as late for this employee.</p>
                </div>
                <div className="flex flex-col gap-2">
                  <Label htmlFor="employmentType">Employee type</Label>
                  <Select value={form.employmentType} onValueChange={(value) => value && update("employmentType", value)}>
                    <SelectTrigger id="employmentType"><span className="capitalize">{form.employmentType.replace("_", " ")}</span></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="full_time">Full-time</SelectItem>
                      <SelectItem value="part_time">Part-time</SelectItem>
                      <SelectItem value="hybrid">Hybrid</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </section>

            <section id="experience" role="tabpanel" aria-labelledby="tab-experience" hidden={activeSection !== "experience"}>
              <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm text-muted-foreground">Optional. The employee can add previous roles later.</p>
                <Button type="button" variant="outline" onClick={() => setPreviousExperience((current) => [...current, { company: "", jobTitle: "", startDate: "", endDate: "", description: "" }])}><Plus className="size-4" /> Add experience</Button>
              </div>
              {previousExperience.length === 0 && <p className="rounded-lg border border-dashed p-8 text-center text-muted-foreground">No previous experience added.</p>}
              <div className="space-y-4">
                {previousExperience.map((item, index) => (
                  <div key={index} className="rounded-lg border p-4 sm:p-5">
                    <div className="mb-4 flex items-center justify-between"><h2 className="font-semibold">Experience {index + 1}</h2><Button type="button" size="icon" variant="ghost" aria-label={`Remove experience ${index + 1}`} onClick={() => setPreviousExperience((current) => current.filter((_, itemIndex) => itemIndex !== index))}><Trash2 className="size-4" /></Button></div>
                    <div className="grid gap-x-8 gap-y-4 sm:grid-cols-2 [&_input]:h-9 [&_input]:max-w-md">
                      {([["company", "Company", "company"], ["jobTitle", "Job title", "title"]] as const).map(([key, label, id]) => <div key={key} className="flex flex-col gap-2"><Label htmlFor={`experience-${id}-${index}`}>{label} *</Label><Input id={`experience-${id}-${index}`} required value={item[key]} onChange={(event) => setPreviousExperience((current) => current.map((entry, itemIndex) => itemIndex === index ? { ...entry, [key]: event.target.value } : entry))} /></div>)}
                      {([["startDate", "Start date", "start"], ["endDate", "End date", "end"]] as const).map(([key, label, id]) => <div key={key} className="flex flex-col gap-2"><Label htmlFor={`experience-${id}-${index}`}>{label}</Label><Input id={`experience-${id}-${index}`} type="date" value={item[key] ?? ""} onChange={(event) => setPreviousExperience((current) => current.map((entry, itemIndex) => itemIndex === index ? { ...entry, [key]: event.target.value } : entry))} /></div>)}
                      <div className="flex flex-col gap-2 sm:col-span-2"><Label htmlFor={`experience-description-${index}`}>Description</Label><Input id={`experience-description-${index}`} value={item.description ?? ""} onChange={(event) => setPreviousExperience((current) => current.map((entry, itemIndex) => itemIndex === index ? { ...entry, description: event.target.value } : entry))} /></div>
                    </div>
                  </div>
                ))}
              </div>
            </section>

          </div>
          <div className="flex flex-wrap justify-between gap-3 border-t bg-muted/50 px-5 py-4 sm:px-8">
            <Button variant="outline" nativeButton={false} render={<Link href="/employees" />}>Cancel</Button>
            <div className="flex gap-3">
              {activeSection !== "basic" && <Button variant="outline" type="button" onClick={() => setActiveSection(sections[sections.findIndex((section) => section.id === activeSection) - 1].id)}>Back</Button>}
              {activeSection !== sections[sections.length - 1].id ? <Button type="button" onClick={goNext}>Next</Button> : <Button type="submit" disabled={submitting}>{submitting && <Loader2 className="size-4 animate-spin" />}{submitting ? "Saving..." : "Save employee"}</Button>}
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
