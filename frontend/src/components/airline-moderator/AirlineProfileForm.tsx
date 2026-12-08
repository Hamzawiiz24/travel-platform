'use client';

import { useState } from 'react';
import type { ChangeEvent, FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { apiFetch, uploadImage } from '@/lib/api';
import { card, errorText, inputClass, labelClass, primaryButton, type Airline } from './types';

// FLT-01: edit the airline profile; GEN-08: upload one logo (JPG/PNG, max 5 MB)
export function AirlineProfileForm({ airline }: { airline: Airline }) {
  const router = useRouter();
  const [name, setName] = useState(airline.name);
  const [code, setCode] = useState(airline.code);
  const [logo, setLogo] = useState<string | null>(airline.logo ?? null);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleSave(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setMessage(null);
    const n = name.trim();
    const c = code.trim().toUpperCase();
    if (n.length < 2 || n.length > 100) {
      setError('The name must be 2-100 characters.');
      return;
    }
    if (!/^[A-Z0-9]{2,3}$/.test(c)) {
      setError('The code must be 2-3 letters or digits, for example MS.');
      return;
    }
    setError(null);
    setSaving(true);
    try {
      await apiFetch(`/airlines/${airline._id}`, { method: 'PATCH', body: { name: n, code: c } });
      setMessage('Airline profile saved.');
      router.refresh();
    } catch (err) {
      setError(errorText(err));
    } finally {
      setSaving(false);
    }
  }

  async function handleLogo(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = ''; // allow choosing the same file again
    if (!file) return;
    setMessage(null);
    if (!['image/jpeg', 'image/png'].includes(file.type)) {
      setError('The logo must be a JPG or PNG image.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setError('The logo must be 5 MB or smaller.');
      return;
    }
    setError(null);
    setUploading(true);
    try {
      const updated = await uploadImage<Airline>(`/airlines/${airline._id}/logo`, file, 'image');
      setLogo(updated.logo ?? null);
      setMessage('Logo updated.');
      router.refresh();
    } catch (err) {
      setError(errorText(err));
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[280px_1fr]">
      <section className={card}>
        <h2 className="font-serif text-xl text-ink">Logo</h2>
        {logo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={logo} alt={`${airline.name} logo`} className="h-28 w-28 rounded-xl border border-line bg-white object-contain" />
        ) : (
          <div className="flex h-28 w-28 items-center justify-center rounded-xl bg-sand text-2xl font-semibold text-ink">
            {airline.code}
          </div>
        )}
        <label className={labelClass}>
          Upload a new logo (JPG or PNG, max 5 MB)
          <input type="file" accept="image/jpeg,image/png" disabled={uploading} onChange={(e) => void handleLogo(e)} className="text-sm" />
        </label>
        {uploading && <p className="text-sm text-muted">Uploading...</p>}
        <p className="text-sm text-body">
          Status:{' '}
          <span className={airline.isActive ? 'text-sage' : 'text-coral'}>
            {airline.isActive ? 'Active' : 'Deactivated by an admin'}
          </span>
        </p>
      </section>

      <form onSubmit={handleSave} noValidate className={card}>
        <h2 className="font-serif text-xl text-ink">Airline profile</h2>
        <label className={labelClass}>
          Name
          <input className={inputClass} maxLength={100} value={name} onChange={(e) => setName(e.target.value)} />
        </label>
        <label className={labelClass}>
          Airline code (2-3 letters or digits)
          <input
            className={`${inputClass} uppercase`}
            maxLength={3}
            value={code}
            onChange={(e) => setCode(e.target.value)}
          />
        </label>
        {error && (
          <p role="alert" className="text-sm text-coral">
            {error}
          </p>
        )}
        {message && <p className="text-sm text-sage">{message}</p>}
        <button type="submit" className={primaryButton} disabled={saving}>
          {saving ? 'Saving...' : 'Save profile'}
        </button>
      </form>
    </div>
  );
}