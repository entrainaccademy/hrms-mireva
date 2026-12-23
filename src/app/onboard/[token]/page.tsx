"use client";

import { use, useState } from "react";
import Image from "next/image";
import { CheckCircle2, Loader2, Plus, Trash2, UserRound } from "lucide-react";
import { toast } from "sonner";
import { apiFetch, ApiError } from "@/lib/api";
import { useApi } from "@/lib/use-api";
import type { PreviousExperience } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger } from "@/components/ui/select";

interface PublicInvite {
  firstName: string;
  lastName?: string;
  email: string;
  phone?: string;
}

const initialForm = {
  phone: "",
  dateOfBirth: "",
  gender: "",
  address: "",
  city: "",
  state: "",
  pincode: "",
  aadhaarNumber: "",
  panNumber: "",
  photoUrl: "",
  emergencyContactName: "",
  emergencyContactRelationship: "",
  emergencyContactPhone: "",
  bankAccountHolderName: "",
  bankAccountNumber: "",
  bankName: "",
  bankIfscCode: "",
};

export default function OnboardPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = use(params);
  const { data, loading, error } = useApi<{ invite: PublicInvite }>(`/employee-invites/public/${token}`);

  return (
    <main className="flex min-h-screen flex-col items-center bg-muted/30 px-4 py-10 sm:py-16">
      <div className="flex w-full max-w-2xl flex-col items-center gap-2">
        <Image src="/logo.png" alt="Mireva" width={56} height={76} priority />
        <h1 className="text-2xl font-semibold tracking-tight">Welcome aboard</h1>
      </div>
      <div className="mt-6 w-full max-w-2xl">
        {loading ? (
          <div className="flex min-h-40 items-center justify-center rounded-xl border bg-card shadow-sm"><Loader2 className="size-6 animate-spin text-muted-foreground" /></div>
        ) : error || !data?.invite ? (
          <div className="rounded-xl border bg-card p-8 text-center shadow-sm">
            <p className="font-semibold">This link is invalid or has expired</p>
            <p className="mt-1 text-sm text-muted-foreground">Please ask HR to send you a new onboarding link.</p>
          </div>
        ) : (
          <OnboardForm token={token} invite={data.invite} />
        )}
      </div>
    </main>
  );
}

function OnboardForm({ token, invite }: { token: string; invite: PublicInvite }) {
  const [form, setForm] = useState({ ...initialForm, phone: invite.phone ?? "" });
  const [previousExperience, setPreviousExperience] = useState<PreviousExperience[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);

  function update<K extends keyof typeof form>(key: K, value: (typeof form)[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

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

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    const hasEmergencyContact = form.emergencyContactName && form.emergencyContactRelationship && form.emergencyContactPhone;
    const hasBankDetails = form.bankAccountHolderName && form.bankAccountNumber && form.bankName && form.bankIfscCode;
    try {
      await apiFetch(`/employee-invites/public/${token}/submit`, {
        method: "POST",
        body: JSON.stringify({
          phone: form.phone,
          dateOfBirth: form.dateOfBirth || undefined,
          gender: form.gender || undefined,
          address: form.address || undefined,
          city: form.city || undefined,
          state: form.state || undefined,
          pincode: form.pincode || undefined,
          aadhaarNumber: form.aadhaarNumber || undefined,
          panNumber: form.panNumber || undefined,
          photoUrl: form.photoUrl || undefined,
          emergencyContact: hasEmergencyContact ? { name: form.emergencyContactName, relationship: form.emergencyContactRelationship, phone: form.emergencyContactPhone } : undefined,
          bankDetails: hasBankDetails ? { accountHolderName: form.bankAccountHolderName, accountNumber: form.bankAccountNumber, bankName: form.bankName, ifscCode: form.bankIfscCode } : undefined,
          previousExperience: previousExperience.map((item) => ({ ...item, startDate: item.startDate || undefined, endDate: item.endDate || undefined, description: item.description || undefined })),
        }),
      });
      setDone(true);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Could not submit your details");
    } finally {
      setSubmitting(false);
    }
  }

  if (done) {
    return (
      <div className="flex flex-col items-center gap-3 rounded-xl border bg-card p-10 text-center shadow-sm">
        <CheckCircle2 className="size-10 text-emerald-600" />
        <p className="text-lg font-semibold">Thanks, {invite.firstName}!</p>
        <p className="max-w-sm text-sm text-muted-foreground">Your details were submitted. HR will review them and let you know once your account is ready.</p>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="rounded-xl border bg-card shadow-sm">
      <div className="flex flex-wrap items-center gap-4 border-b p-5 sm:p-6">
        <div className="flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-full bg-secondary text-primary">
          {form.photoUrl ? <Image src={form.photoUrl} alt="Photo preview" width={64} height={64} unoptimized className="size-full object-cover" /> : <UserRound className="size-8" />}
        </div>
        <div>
          <p className="font-semibold">{invite.firstName} {invite.lastName}</p>
          <p className="text-sm text-muted-foreground">{invite.email}</p>
        </div>
        <label htmlFor="onboardPhoto" className="ml-auto inline-flex cursor-pointer items-center gap-2 rounded-lg border border-input bg-card px-4 py-2 text-sm font-medium text-primary hover:bg-accent focus-within:outline-2 focus-within:outline-ring">
          Upload photo
          <input id="onboardPhoto" type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(event) => selectPhoto(event.target.files?.[0])} />
        </label>
      </div>

      <div className="flex flex-col gap-6 p-5 sm:p-6">
        <section>
          <h2 className="mb-4 font-semibold">Your details</h2>
          <div className="grid gap-x-8 gap-y-4 sm:grid-cols-2 [&_input]:h-9">
            <div className="flex flex-col gap-2"><Label htmlFor="onboardPhone">Phone *</Label><Input id="onboardPhone" type="tel" required inputMode="numeric" pattern="\d{10}" title="Phone number must be 10 digits" maxLength={10} value={form.phone} onChange={(event) => update("phone", event.target.value.replace(/\D/g, "").slice(0, 10))} /></div>
            <div className="flex flex-col gap-2"><Label htmlFor="onboardDob">Date of birth</Label><Input id="onboardDob" type="date" value={form.dateOfBirth} onChange={(event) => update("dateOfBirth", event.target.value)} /></div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="onboardGender">Gender</Label>
              <Select value={form.gender || "unspecified"} onValueChange={(value) => update("gender", !value || value === "unspecified" ? "" : value)}>
                <SelectTrigger id="onboardGender"><span className="capitalize">{form.gender || "Not specified"}</span></SelectTrigger>
                <SelectContent>
                  <SelectItem value="unspecified">Not specified</SelectItem>
                  <SelectItem value="male">Male</SelectItem>
                  <SelectItem value="female">Female</SelectItem>
                  <SelectItem value="other">Other</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="flex flex-col gap-2"><Label htmlFor="onboardAadhaar">Aadhaar number</Label><Input id="onboardAadhaar" inputMode="numeric" maxLength={12} pattern="[0-9]{12}" title="Enter 12 digits" value={form.aadhaarNumber} onChange={(event) => update("aadhaarNumber", event.target.value)} /></div>
            <div className="flex flex-col gap-2"><Label htmlFor="onboardPan">PAN card</Label><Input id="onboardPan" maxLength={10} pattern="[A-Za-z]{5}[0-9]{4}[A-Za-z]" title="Enter a valid PAN number" value={form.panNumber} onChange={(event) => update("panNumber", event.target.value)} /></div>
          </div>
        </section>

        <section>
          <h2 className="mb-4 font-semibold">Address</h2>
          <div className="grid gap-x-8 gap-y-4 sm:grid-cols-2 [&_input]:h-9">
            <div className="flex flex-col gap-2 sm:col-span-2"><Label htmlFor="onboardAddress">Street address</Label><Input id="onboardAddress" value={form.address} onChange={(event) => update("address", event.target.value)} /></div>
            <div className="flex flex-col gap-2"><Label htmlFor="onboardCity">City</Label><Input id="onboardCity" value={form.city} onChange={(event) => update("city", event.target.value)} /></div>
            <div className="flex flex-col gap-2"><Label htmlFor="onboardState">State</Label><Input id="onboardState" value={form.state} onChange={(event) => update("state", event.target.value)} /></div>
            <div className="flex flex-col gap-2"><Label htmlFor="onboardPincode">PIN code</Label><Input id="onboardPincode" inputMode="numeric" maxLength={6} pattern="[0-9]{6}" title="Enter a 6-digit PIN code" value={form.pincode} onChange={(event) => update("pincode", event.target.value)} /></div>
          </div>
        </section>

        <section>
          <h2 className="mb-1 font-semibold">Emergency contact</h2>
          <p className="mb-4 text-sm text-muted-foreground">Optional, but fill in all three fields if you add one.</p>
          <div className="grid gap-x-8 gap-y-4 sm:grid-cols-3 [&_input]:h-9">
            <div className="flex flex-col gap-2"><Label htmlFor="onboardEcName">Name</Label><Input id="onboardEcName" value={form.emergencyContactName} onChange={(event) => update("emergencyContactName", event.target.value)} /></div>
            <div className="flex flex-col gap-2"><Label htmlFor="onboardEcRelation">Relationship</Label><Input id="onboardEcRelation" value={form.emergencyContactRelationship} onChange={(event) => update("emergencyContactRelationship", event.target.value)} /></div>
            <div className="flex flex-col gap-2"><Label htmlFor="onboardEcPhone">Phone</Label><Input id="onboardEcPhone" type="tel" inputMode="numeric" maxLength={10} pattern="\d{10}" title="Phone number must be 10 digits" value={form.emergencyContactPhone} onChange={(event) => update("emergencyContactPhone", event.target.value.replace(/\D/g, "").slice(0, 10))} /></div>
          </div>
        </section>

        <section>
          <h2 className="mb-1 font-semibold">Bank details</h2>
          <p className="mb-4 text-sm text-muted-foreground">Optional, but fill in all four fields if you add them. Used for salary payment.</p>
          <div className="grid gap-x-8 gap-y-4 sm:grid-cols-2 [&_input]:h-9">
            <div className="flex flex-col gap-2"><Label htmlFor="onboardBankHolder">Account holder name</Label><Input id="onboardBankHolder" value={form.bankAccountHolderName} onChange={(event) => update("bankAccountHolderName", event.target.value)} /></div>
            <div className="flex flex-col gap-2"><Label htmlFor="onboardBankAccount">Account number</Label><Input id="onboardBankAccount" value={form.bankAccountNumber} onChange={(event) => update("bankAccountNumber", event.target.value)} /></div>
            <div className="flex flex-col gap-2"><Label htmlFor="onboardBankName">Bank name</Label><Input id="onboardBankName" value={form.bankName} onChange={(event) => update("bankName", event.target.value)} /></div>
            <div className="flex flex-col gap-2"><Label htmlFor="onboardIfsc">IFSC code</Label><Input id="onboardIfsc" value={form.bankIfscCode} onChange={(event) => update("bankIfscCode", event.target.value.toUpperCase())} /></div>
          </div>
        </section>

        <section>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-semibold">Previous experience</h2>
            <Button type="button" variant="outline" onClick={() => setPreviousExperience((current) => [...current, { company: "", jobTitle: "", startDate: "", endDate: "", description: "" }])}><Plus className="size-4" /> Add experience</Button>
          </div>
          {previousExperience.length === 0 && <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">No previous experience added.</p>}
          <div className="space-y-4">
            {previousExperience.map((item, index) => (
              <div key={index} className="rounded-lg border p-4">
                <div className="mb-4 flex items-center justify-between"><h3 className="font-medium">Experience {index + 1}</h3><Button type="button" size="icon" variant="ghost" aria-label={`Remove experience ${index + 1}`} onClick={() => setPreviousExperience((current) => current.filter((_, itemIndex) => itemIndex !== index))}><Trash2 className="size-4" /></Button></div>
                <div className="grid gap-x-8 gap-y-4 sm:grid-cols-2 [&_input]:h-9">
                  {([["company", "Company", "company"], ["jobTitle", "Job title", "title"]] as const).map(([key, label, id]) => <div key={key} className="flex flex-col gap-2"><Label htmlFor={`onboardExp-${id}-${index}`}>{label} *</Label><Input id={`onboardExp-${id}-${index}`} required value={item[key]} onChange={(event) => setPreviousExperience((current) => current.map((entry, itemIndex) => itemIndex === index ? { ...entry, [key]: event.target.value } : entry))} /></div>)}
                  {([["startDate", "Start date", "start"], ["endDate", "End date", "end"]] as const).map(([key, label, id]) => <div key={key} className="flex flex-col gap-2"><Label htmlFor={`onboardExp-${id}-${index}`}>{label}</Label><Input id={`onboardExp-${id}-${index}`} type="date" value={item[key] ?? ""} onChange={(event) => setPreviousExperience((current) => current.map((entry, itemIndex) => itemIndex === index ? { ...entry, [key]: event.target.value } : entry))} /></div>)}
                  <div className="flex flex-col gap-2 sm:col-span-2"><Label htmlFor={`onboardExp-description-${index}`}>Description</Label><Input id={`onboardExp-description-${index}`} value={item.description ?? ""} onChange={(event) => setPreviousExperience((current) => current.map((entry, itemIndex) => itemIndex === index ? { ...entry, description: event.target.value } : entry))} /></div>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>

      <div className="flex justify-end border-t bg-muted/50 px-5 py-4 sm:px-6">
        <Button type="submit" disabled={submitting}>{submitting && <Loader2 className="size-4 animate-spin" />} Submit my details</Button>
      </div>
    </form>
  );
}
