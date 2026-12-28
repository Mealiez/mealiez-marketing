"use client";

import React, { useState, useRef, ChangeEvent, FormEvent } from "react";
import BorderGlow from "@/components/ui/border-glow";

interface FormState {
  fullName: string;
  email: string;
  phone: string;
  collegeName: string;
  degree: string;
  yearOfStudy: string;
  city: string;
  ambassadorMotivation: string;
  campusPromotionPlan: string;
  linkedinUrl: string;
  instagramHandle: string;
  previousExperience: string;
  contactConsent: boolean;
  publicProfileConsent: boolean;
}

interface ValidationErrors {
  [key: string]: string;
}

const initialFormState: FormState = {
  fullName: "",
  email: "",
  phone: "",
  collegeName: "",
  degree: "",
  yearOfStudy: "",
  city: "",
  ambassadorMotivation: "",
  campusPromotionPlan: "",
  linkedinUrl: "",
  instagramHandle: "",
  previousExperience: "",
  contactConsent: false,
  publicProfileConsent: false,
};

const yearOptions = [
  "1st Year",
  "2nd Year",
  "3rd Year",
  "4th Year",
  "5th Year / Post Graduate",
  "Other",
];

const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5 MB
const ALLOWED_EXTENSIONS = ["pdf", "doc", "docx"];

export default function CampusAmbassadorPage() {
  const [form, setForm] = useState<FormState>(initialFormState);
  const [resumeFile, setResumeFile] = useState<File | null>(null);
  const [errors, setErrors] = useState<ValidationErrors>({});
  const [serverError, setServerError] = useState<string>("");
  const [loading, setLoading] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const formSectionRef = useRef<HTMLDivElement>(null);

  const handleInputChange = (
    e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>
  ) => {
    const { name, value, type } = e.target;
    if (type === "checkbox") {
      const checked = (e.target as HTMLInputElement).checked;
      setForm((prev) => ({ ...prev, [name]: checked }));
    } else {
      setForm((prev) => ({ ...prev, [name]: value }));
    }

    // Clear field-specific error when user modifies it
    if (errors[name]) {
      setErrors((prev) => {
        const updated = { ...prev };
        delete updated[name];
        return updated;
      });
    }
  };

  const validateFile = (file: File): string | null => {
    const ext = file.name.split(".").pop()?.toLowerCase();
    if (!ext || !ALLOWED_EXTENSIONS.includes(ext)) {
      return "Unsupported file format. Please upload a PDF, DOC, or DOCX document.";
    }
    if (file.size > MAX_FILE_SIZE) {
      return `Resume exceeds 5 MB limit (${(file.size / (1024 * 1024)).toFixed(1)} MB). Please select a smaller file.`;
    }
    return null;
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const fileError = validateFile(file);
    if (fileError) {
      setErrors((prev) => ({ ...prev, resume: fileError }));
      setResumeFile(null);
      if (fileInputRef.current) fileInputRef.current.value = "";
    } else {
      setResumeFile(file);
      setErrors((prev) => {
        const updated = { ...prev };
        delete updated.resume;
        return updated;
      });
    }
  };

  const handleRemoveFile = () => {
    setResumeFile(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const scrollToForm = () => {
    if (formSectionRef.current) {
      formSectionRef.current.scrollIntoView({ behavior: "smooth", block: "start" });
      const firstInput = formSectionRef.current.querySelector("input") as HTMLInputElement | null;
      if (firstInput) {
        setTimeout(() => firstInput.focus(), 600);
      }
    }
  };

  const validateClientSide = (): boolean => {
    const newErrors: ValidationErrors = {};

    if (!form.fullName.trim() || form.fullName.trim().length < 2) {
      newErrors.fullName = "Please enter your full name.";
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
    if (!form.email.trim()) {
      newErrors.email = "Email address is required.";
    } else if (!emailRegex.test(form.email.trim())) {
      newErrors.email = "Please enter a valid email address.";
    }

    const phoneClean = form.phone.replace(/[\s\-\(\)\.]/g, "");
    if (!form.phone.trim()) {
      newErrors.phone = "Phone number is required.";
    } else if (!/^\+?[0-9]{10,15}$/.test(phoneClean)) {
      newErrors.phone = "Please enter a valid 10-digit mobile number.";
    }

    if (!form.collegeName.trim() || form.collegeName.trim().length < 2) {
      newErrors.collegeName = "College or university name is required.";
    }

    if (!form.degree.trim() || form.degree.trim().length < 2) {
      newErrors.degree = "Course or degree name is required.";
    }

    if (!form.yearOfStudy) {
      newErrors.yearOfStudy = "Please select your current year of study.";
    }

    if (!form.city.trim() || form.city.trim().length < 2) {
      newErrors.city = "City is required.";
    }

    if (!form.ambassadorMotivation.trim() || form.ambassadorMotivation.trim().length < 10) {
      newErrors.ambassadorMotivation =
        "Please provide a short explanation (at least 10 characters) of why you want to become an ambassador.";
    }

    if (!form.campusPromotionPlan.trim() || form.campusPromotionPlan.trim().length < 10) {
      newErrors.campusPromotionPlan =
        "Please briefly share how you would introduce Mealiez at your college (at least 10 characters).";
    }

    if (form.linkedinUrl.trim()) {
      try {
        const u = new URL(
          form.linkedinUrl.startsWith("http")
            ? form.linkedinUrl.trim()
            : `https://${form.linkedinUrl.trim()}`
        );
        if (!u.hostname.includes("linkedin.com")) {
          newErrors.linkedinUrl = "Please provide a valid LinkedIn profile link.";
        }
      } catch {
        newErrors.linkedinUrl = "Please provide a valid URL format.";
      }
    }

    if (!resumeFile) {
      newErrors.resume = "Resume is required. Please upload your resume in PDF or DOC/DOCX format.";
    } else {
      const fileErr = validateFile(resumeFile);
      if (fileErr) newErrors.resume = fileErr;
    }

    if (!form.contactConsent) {
      newErrors.contactConsent = "You must provide consent for Mealiez to contact you regarding your application.";
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setServerError("");

    if (!validateClientSide()) {
      // Scroll to first error
      const firstErrorEl = document.querySelector(".f-error-msg");
      if (firstErrorEl) {
        firstErrorEl.scrollIntoView({ behavior: "smooth", block: "center" });
      }
      return;
    }

    setLoading(true);

    try {
      const payload = new FormData();
      payload.append("fullName", form.fullName.trim());
      payload.append("email", form.email.trim());
      payload.append("phone", form.phone.trim());
      payload.append("collegeName", form.collegeName.trim());
      payload.append("degree", form.degree.trim());
      payload.append("yearOfStudy", form.yearOfStudy);
      payload.append("city", form.city.trim());
      payload.append("ambassadorMotivation", form.ambassadorMotivation.trim());
      payload.append("campusPromotionPlan", form.campusPromotionPlan.trim());
      payload.append("contactConsent", form.contactConsent ? "true" : "false");
      payload.append("publicProfileConsent", form.publicProfileConsent ? "true" : "false");

      if (form.linkedinUrl.trim()) payload.append("linkedinUrl", form.linkedinUrl.trim());
      if (form.instagramHandle.trim()) payload.append("instagramHandle", form.instagramHandle.trim());
      if (form.previousExperience.trim()) payload.append("previousExperience", form.previousExperience.trim());
      if (resumeFile) payload.append("resume", resumeFile);

      const response = await fetch("/api/campus-ambassador", {
        method: "POST",
        body: payload,
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        if (data.fieldErrors) {
          setErrors(data.fieldErrors);
        }
        setServerError(
          data.error || "Unable to submit your application at this moment. Please try again."
        );
        return;
      }

      // Success
      setIsSuccess(true);
      setForm(initialFormState);
      setResumeFile(null);
      if (fileInputRef.current) fileInputRef.current.value = "";
    } catch {
      setServerError(
        "A network communication error occurred. Please check your internet connection and try again."
      );
    } finally {
      setLoading(false);
    }
  };

  const handleResetForm = () => {
    setIsSuccess(false);
    setServerError("");
    setErrors({});
  };

  return (
    <>
      <style>{`
        *, *::before, *::after { box-sizing: border-box; }

        .ca-page {
          min-height: 100vh;
          width: 100%;
          background: #ffffff;
          color: #111827;
          overflow-x: hidden;
        }

        /* ── HERO ── */
        .ca-hero {
          position: relative;
          padding: 130px 24px 60px;
          background:
            radial-gradient(ellipse 65% 55% at 50% 15%, rgba(243,86,9,0.08) 0%, transparent 65%),
            radial-gradient(ellipse 40% 35% at 90% 70%, rgba(234,88,12,0.04) 0%, transparent 50%),
            #ffffff;
          border-bottom: 1px solid #F3F4F6;
          text-align: center;
        }

        .ca-container {
          max-width: 1040px;
          margin: 0 auto;
          padding: 0 16px;
        }

        .ca-badge {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          background: rgba(243,86,9,0.08);
          border: 1px solid rgba(243,86,9,0.22);
          border-radius: 9999px;
          padding: 6px 16px;
          font-size: 11.5px;
          font-weight: 800;
          color: #F35609;
          letter-spacing: 0.08em;
          text-transform: uppercase;
          margin-bottom: 22px;
          font-family: 'Barlow Condensed', system-ui, sans-serif;
        }

        .ca-title {
          font-size: clamp(34px, 5.2vw, 60px);
          font-weight: 900;
          color: #111827;
          line-height: 1.08;
          font-family: 'Barlow Condensed', system-ui, sans-serif;
          text-transform: uppercase;
          letter-spacing: -0.01em;
          margin: 0 auto 20px;
          max-width: 820px;
        }

        .ca-title-accent {
          color: #F35609;
          background: linear-gradient(135deg, #F35609 0%, #FB923C 100%);
          -webkit-background-clip: text;
          -webkit-text-fill-color: transparent;
        }

        .ca-lead {
          font-size: clamp(16px, 1.35vw, 19px);
          color: #4B5563;
          line-height: 1.68;
          max-width: 660px;
          margin: 0 auto 32px;
          font-family: 'Barlow', system-ui, sans-serif;
        }

        .btn-register-hero {
          background: linear-gradient(135deg, #F35609 0%, #EA580C 50%, #FB923C 100%);
          color: #ffffff;
          border: none;
          border-radius: 9999px;
          padding: 13px 34px;
          font-size: 14.5px;
          font-weight: 700;
          font-family: 'Barlow Condensed', system-ui, sans-serif;
          letter-spacing: 0.06em;
          text-transform: uppercase;
          cursor: pointer;
          box-shadow: 0 4px 20px rgba(243,86,9,0.32), inset 0 1px 0 rgba(255,255,255,0.25);
          transition: transform 0.25s cubic-bezier(0.34,1.56,0.64,1), box-shadow 0.25s ease;
          display: inline-flex;
          align-items: center;
          gap: 8px;
        }
        .btn-register-hero:hover {
          transform: translateY(-2px) scale(1.02);
          box-shadow: 0 8px 30px rgba(243,86,9,0.45);
        }

        /* ── ROLE OVERVIEW SECTION ── */
        .ca-role-section {
          padding: clamp(60px, 7vw, 90px) 24px;
          background: #FAFAFA;
          border-bottom: 1px solid #F3F4F6;
        }

        .ca-section-heading {
          text-align: center;
          margin-bottom: 48px;
        }

        .ca-section-tag {
          font-size: 11.5px;
          font-weight: 800;
          color: #F35609;
          letter-spacing: 0.1em;
          text-transform: uppercase;
          display: block;
          margin-bottom: 8px;
          font-family: 'Barlow Condensed', system-ui, sans-serif;
        }

        .ca-section-title {
          font-size: clamp(26px, 3.2vw, 38px);
          font-weight: 900;
          color: #111827;
          font-family: 'Barlow Condensed', system-ui, sans-serif;
          text-transform: uppercase;
          margin: 0;
        }

        .ca-role-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
          gap: 22px;
          max-width: 980px;
          margin: 0 auto;
        }

        .ca-role-card {
          background: #ffffff;
          border: 1px solid #E5E7EB;
          border-radius: 18px;
          padding: 26px 22px;
          box-shadow: 0 2px 10px rgba(0,0,0,0.03);
          transition: transform 0.25s ease, border-color 0.25s ease, box-shadow 0.25s ease;
          position: relative;
        }
        .ca-role-card:hover {
          transform: translateY(-4px);
          border-color: rgba(243,86,9,0.3);
          box-shadow: 0 10px 28px rgba(243,86,9,0.08);
        }

        .ca-card-num {
          width: 38px;
          height: 38px;
          border-radius: 10px;
          background: rgba(243,86,9,0.08);
          color: #F35609;
          font-weight: 800;
          font-size: 16px;
          display: flex;
          align-items: center;
          justify-content: center;
          margin-bottom: 16px;
          font-family: 'Barlow Condensed', system-ui, sans-serif;
        }

        .ca-card-title {
          font-size: 17px;
          font-weight: 700;
          color: #111827;
          margin: 0 0 8px;
          font-family: 'Barlow Condensed', system-ui, sans-serif;
          letter-spacing: 0.02em;
        }

        .ca-card-desc {
          font-size: 14.5px;
          color: #4B5563;
          line-height: 1.6;
          margin: 0;
          font-family: 'Barlow', system-ui, sans-serif;
        }

        /* ── APPLICATION SECTION ── */
        .ca-form-section {
          padding: clamp(60px, 8vw, 100px) 24px;
          background:
            radial-gradient(ellipse 60% 50% at 10% 20%, rgba(243,86,9,0.05) 0%, transparent 50%),
            radial-gradient(ellipse 60% 50% at 90% 80%, rgba(249,115,22,0.04) 0%, transparent 50%),
            #ffffff;
        }

        .ca-form-panel {
          max-width: 860px;
          margin: 0 auto;
          background: #ffffff;
          border: 1px solid #E5E7EB;
          border-radius: 24px;
          padding: clamp(28px, 4vw, 48px);
          box-shadow: 0 18px 60px rgba(0,0,0,0.06), 0 2px 10px rgba(0,0,0,0.02);
          position: relative;
        }

        .ca-form-header {
          text-align: center;
          margin-bottom: 34px;
          border-bottom: 1px solid #F3F4F6;
          padding-bottom: 24px;
        }

        .ca-form-title {
          font-size: clamp(24px, 3vw, 34px);
          font-weight: 900;
          color: #111827;
          font-family: 'Barlow Condensed', system-ui, sans-serif;
          text-transform: uppercase;
          margin: 0 0 8px;
        }

        .ca-form-desc {
          font-size: 14.5px;
          color: #6B7280;
          margin: 0;
          font-family: 'Barlow', system-ui, sans-serif;
        }

        .f-group-title {
          font-size: 15px;
          font-weight: 800;
          color: #111827;
          font-family: 'Barlow Condensed', system-ui, sans-serif;
          text-transform: uppercase;
          letter-spacing: 0.05em;
          margin: 28px 0 16px;
          display: flex;
          align-items: center;
          gap: 8px;
        }
        .f-group-title::after {
          content: '';
          flex: 1;
          height: 1px;
          background: #E5E7EB;
        }

        .f-grid {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 16px;
        }

        .f-grid-full {
          grid-column: 1 / -1;
        }

        .f-field {
          display: flex;
          flex-direction: column;
          gap: 6px;
        }

        .f-label {
          font-size: 12.5px;
          font-weight: 700;
          color: #374151;
          letter-spacing: 0.02em;
          font-family: 'Barlow', system-ui, sans-serif;
        }

        .f-req {
          color: #F35609;
          font-weight: 700;
        }

        .f-opt {
          color: #9CA3AF;
          font-size: 11.5px;
          font-weight: 500;
        }

        .f-input, .f-select, .f-textarea {
          width: 100%;
          box-sizing: border-box;
          border: 1.5px solid #E5E7EB;
          border-radius: 11px;
          padding: 11px 14px;
          font-size: 14.5px;
          color: #111827;
          background: #FAFAFA;
          outline: none;
          font-family: 'Barlow', system-ui, sans-serif;
          transition: border-color 0.2s, box-shadow 0.2s, background 0.2s;
        }
        .f-input:focus, .f-select:focus, .f-textarea:focus {
          border-color: #F35609;
          box-shadow: 0 0 0 3px rgba(243,86,9,0.14);
          background: #ffffff;
        }
        .f-input.has-error, .f-select.has-error, .f-textarea.has-error {
          border-color: #EF4444;
          background: #FEF2F2;
        }
        .f-input::placeholder, .f-textarea::placeholder {
          color: #9CA3AF;
        }

        .f-select {
          appearance: none;
          -webkit-appearance: none;
          background-image: url("data:image/svg+xml,%3Csvg width='14' height='14' viewBox='0 0 24 24' fill='none' stroke='%236B7280' stroke-width='2' stroke-linecap='round' xmlns='http://www.w3.org/2000/svg'%3E%3Cpolyline points='6 9 12 15 18 9'/%3E%3C/svg%3E");
          background-repeat: no-repeat;
          background-position: right 14px center;
          background-size: 14px;
          padding-right: 38px;
          cursor: pointer;
        }

        .f-textarea {
          min-height: 90px;
          resize: vertical;
          line-height: 1.5;
        }

        .f-error-msg {
          font-size: 12px;
          color: #DC2626;
          font-family: 'Barlow', system-ui, sans-serif;
          margin-top: 2px;
        }

        /* ── RESUME DROPZONE ── */
        .resume-zone {
          border: 2px dashed #D1D5DB;
          border-radius: 14px;
          padding: 22px 18px;
          text-align: center;
          background: #FAFAFA;
          transition: border-color 0.2s, background 0.2s;
          cursor: pointer;
        }
        .resume-zone:hover {
          border-color: #F35609;
          background: rgba(243,86,9,0.02);
        }
        .resume-zone.has-error {
          border-color: #EF4444;
          background: #FEF2F2;
        }

        .resume-selected-card {
          display: flex;
          align-items: center;
          justify-content: space-between;
          background: #FFF7ED;
          border: 1px solid rgba(243,86,9,0.25);
          border-radius: 12px;
          padding: 12px 16px;
          gap: 12px;
        }

        .resume-file-info {
          display: flex;
          align-items: center;
          gap: 10px;
          overflow: hidden;
        }

        .resume-file-name {
          font-size: 13.5px;
          font-weight: 700;
          color: #111827;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
          max-width: 320px;
        }

        .resume-file-size {
          font-size: 12px;
          color: #6B7280;
        }

        .resume-btn-replace {
          background: none;
          border: none;
          color: #F35609;
          font-size: 12.5px;
          font-weight: 700;
          cursor: pointer;
          text-decoration: underline;
          padding: 0;
        }

        .resume-btn-remove {
          background: none;
          border: none;
          color: #9CA3AF;
          font-size: 18px;
          cursor: pointer;
          line-height: 1;
          padding: 4px;
        }
        .resume-btn-remove:hover {
          color: #EF4444;
        }

        /* ── CONSENT CHECKBOXES ── */
        .f-checkbox-label {
          display: flex;
          align-items: flex-start;
          gap: 10px;
          font-size: 13px;
          color: #4B5563;
          line-height: 1.5;
          cursor: pointer;
          font-family: 'Barlow', system-ui, sans-serif;
          user-select: none;
        }

        .f-checkbox {
          width: 17px;
          height: 17px;
          margin-top: 2px;
          accent-color: #F35609;
          cursor: pointer;
          flex-shrink: 0;
        }

        /* ── SUBMIT BUTTON ── */
        .btn-submit {
          width: 100%;
          background: linear-gradient(135deg, #F35609 0%, #EA580C 50%, #FB923C 100%);
          color: #ffffff;
          border: none;
          border-radius: 12px;
          padding: 14px 24px;
          font-size: 15px;
          font-weight: 800;
          font-family: 'Barlow Condensed', system-ui, sans-serif;
          letter-spacing: 0.06em;
          text-transform: uppercase;
          cursor: pointer;
          margin-top: 24px;
          box-shadow: 0 4px 18px rgba(243,86,9,0.30);
          transition: transform 0.2s, box-shadow 0.2s, opacity 0.2s;
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 10px;
        }
        .btn-submit:hover:not(:disabled) {
          transform: translateY(-2px);
          box-shadow: 0 8px 26px rgba(243,86,9,0.42);
        }
        .btn-submit:disabled {
          opacity: 0.65;
          cursor: not-allowed;
          transform: none;
        }

        .spinner {
          width: 18px;
          height: 18px;
          border: 2px solid rgba(255,255,255,0.4);
          border-top-color: #ffffff;
          border-radius: 50%;
          animation: spin 0.7s linear infinite;
        }
        @keyframes spin { to { transform: rotate(360deg); } }

        /* ── ALERTS ── */
        .server-error-box {
          background: #FEF2F2;
          border: 1px solid #FCA5A5;
          border-radius: 12px;
          padding: 14px 18px;
          margin-bottom: 20px;
          color: #B91C1C;
          font-size: 13.5px;
          display: flex;
          align-items: flex-start;
          gap: 10px;
          line-height: 1.5;
        }

        /* ── SUCCESS PANEL ── */
        .success-panel {
          text-align: center;
          padding: 40px 16px;
        }

        .success-badge-icon {
          width: 68px;
          height: 68px;
          border-radius: 50%;
          background: linear-gradient(135deg, #10B981 0%, #059669 100%);
          color: #ffffff;
          display: flex;
          align-items: center;
          justify-content: center;
          margin: 0 auto 20px;
          box-shadow: 0 8px 24px rgba(16,185,129,0.3);
        }

        .success-title {
          font-size: clamp(26px, 3.5vw, 36px);
          font-weight: 900;
          color: #111827;
          font-family: 'Barlow Condensed', system-ui, sans-serif;
          text-transform: uppercase;
          margin: 0 0 14px;
        }

        .success-text {
          font-size: 15.5px;
          color: #4B5563;
          line-height: 1.7;
          max-width: 580px;
          margin: 0 auto 24px;
          font-family: 'Barlow', system-ui, sans-serif;
        }

        .success-subtext {
          font-size: 13.5px;
          color: #6B7280;
          background: #F9FAFB;
          border: 1px solid #E5E7EB;
          border-radius: 12px;
          padding: 12px 18px;
          max-width: 520px;
          margin: 0 auto 30px;
          line-height: 1.6;
        }

        /* ── RESPONSIVE ── */
        @media (max-width: 768px) {
          .f-grid {
            grid-template-columns: 1fr;
            gap: 14px;
          }
          .ca-form-panel {
            padding: 24px 18px;
            border-radius: 18px;
          }
          .ca-role-grid {
            grid-template-columns: 1fr;
          }
          .resume-selected-card {
            flex-direction: column;
            align-items: flex-start;
          }
          .resume-file-name {
            max-width: 220px;
          }
        }
      `}</style>

      <div className="ca-page">
        {/* ════════════════════════════════════════════════════
            1. HERO SECTION
        ════════════════════════════════════════════════════ */}
        <section className="ca-hero">
          <div className="ca-container">
            <div className="ca-badge">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
                <circle cx="12" cy="8" r="5" />
                <path d="M20 21a8 8 0 1 0-16 0" />
              </svg>
              Mealiez Campus Ambassador Program
            </div>

            <h1 className="ca-title">
              Become a Mealiez <span className="ca-title-accent">Campus Ambassador</span>
            </h1>

            <p className="ca-lead">
              Represent Mealiez on your campus, help students discover better mess experiences, and become part of our growing campus community.
            </p>

            <button
              type="button"
              className="btn-register-hero"
              onClick={scrollToForm}
              aria-label="Register Now for the Campus Ambassador Program"
            >
              <span>Register Now</span>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
                <polyline points="9 18 15 12 9 6" />
              </svg>
            </button>
          </div>
        </section>

        {/* ════════════════════════════════════════════════════
            2. WHAT THE ROLE INVOLVES
        ════════════════════════════════════════════════════ */}
        <section className="ca-role-section">
          <div className="ca-container">
            <div className="ca-section-heading">
              <span className="ca-section-tag">Role Overview</span>
              <h2 className="ca-section-title">What the Role Involves</h2>
            </div>

            <div className="ca-role-grid">
              <div className="ca-role-card">
                <div className="ca-card-num">01</div>
                <h3 className="ca-card-title">Introduce Mealiez</h3>
                <p className="ca-card-desc">
                  Introduce Mealiez to students, hostels, and dining committees across your college campus.
                </p>
              </div>

              <div className="ca-role-card">
                <div className="ca-card-num">02</div>
                <h3 className="ca-card-title">Promote Discovery</h3>
                <p className="ca-card-desc">
                  Help students discover the Mealiez platform, its smart meal booking features, and daily mess services.
                </p>
              </div>

              <div className="ca-role-card">
                <div className="ca-card-num">03</div>
                <h3 className="ca-card-title">Encourage Participation</h3>
                <p className="ca-card-desc">
                  Share relevant platform updates, announcements, and encourage active campus student participation.
                </p>
              </div>

              <div className="ca-role-card">
                <div className="ca-card-num">04</div>
                <h3 className="ca-card-title">Share Student Feedback</h3>
                <p className="ca-card-desc">
                  Help our team understand student dining needs, daily challenges, and real mess feedback.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* ════════════════════════════════════════════════════
            3. REGISTRATION / APPLICATION SECTION
        ════════════════════════════════════════════════════ */}
        <section className="ca-form-section" ref={formSectionRef} id="application-form">
          <div className="ca-container">
            <BorderGlow
              glowColor="#F35609"
              intensity={0.7}
              borderRadius={24}
              edgeSensitivity={24}
            >
              <div className="ca-form-panel">
                {isSuccess ? (
                  <div className="success-panel" role="region" aria-live="polite">
                    <div className="success-badge-icon">
                      <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                        <polyline points="20 6 9 17 4 12" />
                      </svg>
                    </div>

                    <h2 className="success-title">Application submitted successfully!</h2>

                    <p className="success-text">
                      Thank you for your interest in becoming a Mealiez Campus Ambassador. Our team will review your application and contact you with the next steps.
                    </p>

                    <div className="success-subtext">
                      Once your application is reviewed and approved, your Campus Ambassador profile may be published on the Mealiez website.
                    </div>

                    <button
                      type="button"
                      className="btn-register-hero"
                      onClick={handleResetForm}
                      style={{ padding: "11px 28px", fontSize: "13.5px" }}
                    >
                      Submit Another Application
                    </button>
                  </div>
                ) : (
                  <>
                    <div className="ca-form-header">
                      <h2 className="ca-form-title">Campus Ambassador Application</h2>
                      <p className="ca-form-desc">
                        Complete the form below to apply. All fields marked with an asterisk (<span style={{ color: "#F35609" }}>*</span>) are required.
                      </p>
                    </div>

                    {serverError && (
                      <div className="server-error-box" role="alert">
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" style={{ flexShrink: 0, marginTop: 2 }}>
                          <circle cx="12" cy="12" r="10" />
                          <line x1="12" y1="8" x2="12" y2="12" />
                          <line x1="12" y1="16" x2="12.01" y2="16" />
                        </svg>
                        <div>{serverError}</div>
                      </div>
                    )}

                    <form onSubmit={handleSubmit} noValidate>
                      {/* ── Required Personal Info ── */}
                      <div className="f-group-title">Personal Information</div>

                      <div className="f-grid">
                        <div className="f-field">
                          <label className="f-label" htmlFor="fullName">
                            Full Name <span className="f-req">*</span>
                          </label>
                          <input
                            id="fullName"
                            name="fullName"
                            type="text"
                            required
                            placeholder="e.g. Priya Sharma"
                            value={form.fullName}
                            onChange={handleInputChange}
                            className={`f-input${errors.fullName ? " has-error" : ""}`}
                            aria-invalid={Boolean(errors.fullName)}
                            aria-describedby={errors.fullName ? "fullName-err" : undefined}
                          />
                          {errors.fullName && (
                            <span id="fullName-err" className="f-error-msg">
                              {errors.fullName}
                            </span>
                          )}
                        </div>

                        <div className="f-field">
                          <label className="f-label" htmlFor="email">
                            Email Address <span className="f-req">*</span>
                          </label>
                          <input
                            id="email"
                            name="email"
                            type="email"
                            required
                            placeholder="priya@college.edu or priya@gmail.com"
                            value={form.email}
                            onChange={handleInputChange}
                            className={`f-input${errors.email ? " has-error" : ""}`}
                            aria-invalid={Boolean(errors.email)}
                            aria-describedby={errors.email ? "email-err" : undefined}
                          />
                          {errors.email && (
                            <span id="email-err" className="f-error-msg">
                              {errors.email}
                            </span>
                          )}
                        </div>

                        <div className="f-field">
                          <label className="f-label" htmlFor="phone">
                            Phone Number <span className="f-req">*</span>
                          </label>
                          <input
                            id="phone"
                            name="phone"
                            type="tel"
                            required
                            placeholder="e.g. +91 98765 43210"
                            value={form.phone}
                            onChange={handleInputChange}
                            className={`f-input${errors.phone ? " has-error" : ""}`}
                            aria-invalid={Boolean(errors.phone)}
                            aria-describedby={errors.phone ? "phone-err" : undefined}
                          />
                          {errors.phone && (
                            <span id="phone-err" className="f-error-msg">
                              {errors.phone}
                            </span>
                          )}
                        </div>

                        <div className="f-field">
                          <label className="f-label" htmlFor="city">
                            City <span className="f-req">*</span>
                          </label>
                          <input
                            id="city"
                            name="city"
                            type="text"
                            required
                            placeholder="e.g. Pune, Bengaluru, Delhi"
                            value={form.city}
                            onChange={handleInputChange}
                            className={`f-input${errors.city ? " has-error" : ""}`}
                            aria-invalid={Boolean(errors.city)}
                            aria-describedby={errors.city ? "city-err" : undefined}
                          />
                          {errors.city && (
                            <span id="city-err" className="f-error-msg">
                              {errors.city}
                            </span>
                          )}
                        </div>

                        <div className="f-field f-grid-full">
                          <label className="f-label" htmlFor="collegeName">
                            College / University Name <span className="f-req">*</span>
                          </label>
                          <input
                            id="collegeName"
                            name="collegeName"
                            type="text"
                            required
                            placeholder="e.g. Indian Institute of Technology Bombay"
                            value={form.collegeName}
                            onChange={handleInputChange}
                            className={`f-input${errors.collegeName ? " has-error" : ""}`}
                            aria-invalid={Boolean(errors.collegeName)}
                            aria-describedby={errors.collegeName ? "collegeName-err" : undefined}
                          />
                          {errors.collegeName && (
                            <span id="collegeName-err" className="f-error-msg">
                              {errors.collegeName}
                            </span>
                          )}
                        </div>

                        <div className="f-field">
                          <label className="f-label" htmlFor="degree">
                            Course / Degree <span className="f-req">*</span>
                          </label>
                          <input
                            id="degree"
                            name="degree"
                            type="text"
                            required
                            placeholder="e.g. B.Tech Computer Engineering"
                            value={form.degree}
                            onChange={handleInputChange}
                            className={`f-input${errors.degree ? " has-error" : ""}`}
                            aria-invalid={Boolean(errors.degree)}
                            aria-describedby={errors.degree ? "degree-err" : undefined}
                          />
                          {errors.degree && (
                            <span id="degree-err" className="f-error-msg">
                              {errors.degree}
                            </span>
                          )}
                        </div>

                        <div className="f-field">
                          <label className="f-label" htmlFor="yearOfStudy">
                            Current Year of Study <span className="f-req">*</span>
                          </label>
                          <select
                            id="yearOfStudy"
                            name="yearOfStudy"
                            required
                            value={form.yearOfStudy}
                            onChange={handleInputChange}
                            className={`f-select${errors.yearOfStudy ? " has-error" : ""}`}
                            aria-invalid={Boolean(errors.yearOfStudy)}
                            aria-describedby={errors.yearOfStudy ? "yearOfStudy-err" : undefined}
                          >
                            <option value="">Select your academic year</option>
                            {yearOptions.map((opt) => (
                              <option key={opt} value={opt}>
                                {opt}
                              </option>
                            ))}
                          </select>
                          {errors.yearOfStudy && (
                            <span id="yearOfStudy-err" className="f-error-msg">
                              {errors.yearOfStudy}
                            </span>
                          )}
                        </div>
                      </div>

                      {/* ── Application Questions ── */}
                      <div className="f-group-title">Application Questions</div>

                      <div className="f-field" style={{ marginBottom: "16px" }}>
                        <label className="f-label" htmlFor="ambassadorMotivation">
                          Why do you want to become a Mealiez Campus Ambassador? <span className="f-req">*</span>
                        </label>
                        <textarea
                          id="ambassadorMotivation"
                          name="ambassadorMotivation"
                          required
                          placeholder="Tell us what motivates you to represent Mealiez and improve campus dining..."
                          value={form.ambassadorMotivation}
                          onChange={handleInputChange}
                          className={`f-textarea${errors.ambassadorMotivation ? " has-error" : ""}`}
                          aria-invalid={Boolean(errors.ambassadorMotivation)}
                          aria-describedby={errors.ambassadorMotivation ? "motivation-err" : undefined}
                        />
                        {errors.ambassadorMotivation && (
                          <span id="motivation-err" className="f-error-msg">
                            {errors.ambassadorMotivation}
                          </span>
                        )}
                      </div>

                      <div className="f-field" style={{ marginBottom: "16px" }}>
                        <label className="f-label" htmlFor="campusPromotionPlan">
                          How would you introduce or promote Mealiez at your college? <span className="f-req">*</span>
                        </label>
                        <textarea
                          id="campusPromotionPlan"
                          name="campusPromotionPlan"
                          required
                          placeholder="Share your ideas (e.g. hostel WhatsApp groups, dining committee meetings, student clubs)..."
                          value={form.campusPromotionPlan}
                          onChange={handleInputChange}
                          className={`f-textarea${errors.campusPromotionPlan ? " has-error" : ""}`}
                          aria-invalid={Boolean(errors.campusPromotionPlan)}
                          aria-describedby={errors.campusPromotionPlan ? "plan-err" : undefined}
                        />
                        {errors.campusPromotionPlan && (
                          <span id="plan-err" className="f-error-msg">
                            {errors.campusPromotionPlan}
                          </span>
                        )}
                      </div>

                      {/* ── Optional Information ── */}
                      <div className="f-group-title">
                        Optional Profile Information <span className="f-opt">(Optional)</span>
                      </div>

                      <div className="f-grid" style={{ marginBottom: "16px" }}>
                        <div className="f-field">
                          <label className="f-label" htmlFor="linkedinUrl">
                            LinkedIn Profile URL <span className="f-opt">(Optional)</span>
                          </label>
                          <input
                            id="linkedinUrl"
                            name="linkedinUrl"
                            type="url"
                            placeholder="https://linkedin.com/in/username"
                            value={form.linkedinUrl}
                            onChange={handleInputChange}
                            className={`f-input${errors.linkedinUrl ? " has-error" : ""}`}
                            aria-invalid={Boolean(errors.linkedinUrl)}
                            aria-describedby={errors.linkedinUrl ? "linkedin-err" : undefined}
                          />
                          {errors.linkedinUrl && (
                            <span id="linkedin-err" className="f-error-msg">
                              {errors.linkedinUrl}
                            </span>
                          )}
                        </div>

                        <div className="f-field">
                          <label className="f-label" htmlFor="instagramHandle">
                            Instagram Handle or Profile <span className="f-opt">(Optional)</span>
                          </label>
                          <input
                            id="instagramHandle"
                            name="instagramHandle"
                            type="text"
                            placeholder="@username or profile URL"
                            value={form.instagramHandle}
                            onChange={handleInputChange}
                            className="f-input"
                          />
                        </div>

                        <div className="f-field f-grid-full">
                          <label className="f-label" htmlFor="previousExperience">
                            Previous Ambassador, Community, or Event Experience <span className="f-opt">(Optional)</span>
                          </label>
                          <textarea
                            id="previousExperience"
                            name="previousExperience"
                            placeholder="Mention any college fest organizing, club leadership, or student initiatives..."
                            value={form.previousExperience}
                            onChange={handleInputChange}
                            className="f-textarea"
                            style={{ minHeight: "75px" }}
                          />
                        </div>
                      </div>

                      {/* ── Resume Upload ── */}
                      <div className="f-group-title">Resume Upload</div>

                      <div className="f-field" style={{ marginBottom: "22px" }}>
                        <label className="f-label">
                          Upload Resume <span className="f-req">*</span>
                        </label>

                        <input
                          ref={fileInputRef}
                          id="resume"
                          name="resume"
                          type="file"
                          accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                          style={{ display: "none" }}
                          onChange={handleFileChange}
                          aria-describedby={errors.resume ? "resume-err" : undefined}
                        />

                        {resumeFile ? (
                          <div className="resume-selected-card">
                            <div className="resume-file-info">
                              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#F35609" strokeWidth="2" strokeLinecap="round">
                                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                                <polyline points="14 2 14 8 20 8" />
                                <line x1="16" y1="13" x2="8" y2="13" />
                                <line x1="16" y1="17" x2="8" y2="17" />
                                <polyline points="10 9 9 9 8 9" />
                              </svg>
                              <div>
                                <div className="resume-file-name" title={resumeFile.name}>
                                  {resumeFile.name}
                                </div>
                                <div className="resume-file-size">
                                  {(resumeFile.size / (1024 * 1024)).toFixed(2)} MB • Ready for secure upload
                                </div>
                              </div>
                            </div>

                            <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
                              <button
                                type="button"
                                className="resume-btn-replace"
                                onClick={() => fileInputRef.current?.click()}
                              >
                                Replace File
                              </button>
                              <button
                                type="button"
                                className="resume-btn-remove"
                                onClick={handleRemoveFile}
                                aria-label="Remove selected resume"
                              >
                                ✕
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div
                            className={`resume-zone${errors.resume ? " has-error" : ""}`}
                            onClick={() => fileInputRef.current?.click()}
                            onKeyDown={(e) => {
                              if (e.key === "Enter" || e.key === " ") {
                                e.preventDefault();
                                fileInputRef.current?.click();
                              }
                            }}
                            role="button"
                            tabIndex={0}
                            aria-label="Click to upload resume"
                          >
                            <svg
                              width="32"
                              height="32"
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="#F35609"
                              strokeWidth="1.8"
                              strokeLinecap="round"
                              style={{ margin: "0 auto 8px" }}
                            >
                              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                              <polyline points="17 8 12 3 7 8" />
                              <line x1="12" y1="3" x2="12" y2="15" />
                            </svg>
                            <div style={{ fontSize: "14px", fontWeight: 700, color: "#111827", marginBottom: "4px" }}>
                              Click to browse and upload your resume
                            </div>
                            <div style={{ fontSize: "12.5px", color: "#6B7280" }}>
                              PDF, DOC, or DOCX formats accepted (Max size: 5 MB)
                            </div>
                          </div>
                        )}

                        {errors.resume && (
                          <span id="resume-err" className="f-error-msg">
                            {errors.resume}
                          </span>
                        )}
                      </div>

                      {/* ── Consents ── */}
                      <div className="f-group-title">Consent & Declarations</div>

                      <div style={{ display: "flex", flexDirection: "column", gap: "12px", marginBottom: "16px" }}>
                        <div>
                          <label className="f-checkbox-label" htmlFor="contactConsent">
                            <input
                              id="contactConsent"
                              name="contactConsent"
                              type="checkbox"
                              checked={form.contactConsent}
                              onChange={handleInputChange}
                              className="f-checkbox"
                              aria-invalid={Boolean(errors.contactConsent)}
                              aria-describedby={errors.contactConsent ? "consent-err" : undefined}
                            />
                            <span>
                              I agree to allow the Mealiez team to review my application and contact me regarding the Campus Ambassador program using the details submitted above. <span className="f-req">*</span>
                            </span>
                          </label>
                          {errors.contactConsent && (
                            <span id="consent-err" className="f-error-msg" style={{ display: "block", marginLeft: "27px" }}>
                              {errors.contactConsent}
                            </span>
                          )}
                        </div>

                        <div>
                          <label className="f-checkbox-label" htmlFor="publicProfileConsent">
                            <input
                              id="publicProfileConsent"
                              name="publicProfileConsent"
                              type="checkbox"
                              checked={form.publicProfileConsent}
                              onChange={handleInputChange}
                              className="f-checkbox"
                            />
                            <span>
                              I consent to Mealiez displaying my approved Campus Ambassador profile publicly on the Mealiez website once my application is reviewed and approved. <span className="f-opt">(Optional)</span>
                            </span>
                          </label>
                        </div>
                      </div>

                      {/* ── Primary Submit Button ── */}
                      <button
                        type="submit"
                        className="btn-submit"
                        disabled={loading}
                        aria-busy={loading}
                      >
                        {loading ? (
                          <>
                            <div className="spinner" />
                            <span>Submitting Application...</span>
                          </>
                        ) : (
                          <>
                            <span>Submit Application</span>
                            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
                              <polyline points="9 18 15 12 9 6" />
                            </svg>
                          </>
                        )}
                      </button>
                    </form>
                  </>
                )}
              </div>
            </BorderGlow>
          </div>
        </section>
      </div>
    </>
  );
}
