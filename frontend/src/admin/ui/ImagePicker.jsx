'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Upload, ImageIcon, X, Check } from 'lucide-react';
import { Modal } from './Overlay';
import { adminApi, errorMessage } from '../lib/api';
import { fileToWebp, imgSrc, SITE_IMAGES } from '../lib/image';

// An image field: preview + "Upload" + "Choose from library" + clear.
export default function ImagePicker({ label, value, onChange, notify }) {
  const fileRef = useRef(null);
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(false);

  const upload = async (file) => {
    if (!file) return;
    setBusy(true);
    try {
      const dataUrl = await fileToWebp(file);
      const res = await adminApi.uploadImage(file.name, dataUrl);
      onChange(res.url);
      notify?.('Image uploaded');
    } catch (err) {
      notify?.(err?.response ? errorMessage(err) : err.message, 'error');
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  return (
    <div className="adm-imgfield">
      <span className="adm-imgfield-label">{label}</span>
      <div className="adm-imgfield-box">
        <div className="adm-imgfield-preview">
          {value ? <img src={imgSrc(value)} alt="" /> : <ImageIcon size={22} />}
        </div>
        <div className="adm-imgfield-actions">
          <button type="button" className="adm-btn is-ghost is-sm" onClick={() => fileRef.current?.click()} disabled={busy}>
            <Upload size={14} /> {busy ? 'Uploading…' : 'Upload'}
          </button>
          <button type="button" className="adm-btn is-ghost is-sm" onClick={() => setOpen(true)}>Library</button>
          {value && <button type="button" className="adm-link is-muted" onClick={() => onChange('')}><X size={13} /> Remove</button>}
          <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={(e) => upload(e.target.files?.[0])} />
        </div>
      </div>
      <Library open={open} onClose={() => setOpen(false)} value={value} onPick={(u) => { onChange(u); setOpen(false); }} />
    </div>
  );
}

function Library({ open, onClose, value, onPick }) {
  const [uploads, setUploads] = useState(null);
  useEffect(() => {
    if (open && uploads === null) adminApi.media().then(setUploads).catch(() => setUploads([]));
  }, [open, uploads]);
  const items = [...(uploads || []).map((m) => m.url), ...SITE_IMAGES];
  return (
    <Modal open={open} onClose={onClose} title="Choose an image" size="lg">
      {uploads === null && <p className="adm-muted">Loading uploads…</p>}
      <div className="adm-library">
        {items.map((u) => (
          <button key={u} type="button" className={`adm-library-item ${u === value ? 'is-active' : ''}`} onClick={() => onPick(u)}>
            <img src={imgSrc(u)} alt="" loading="lazy" />
            {u === value && <span className="adm-library-check"><Check size={14} /></span>}
          </button>
        ))}
      </div>
    </Modal>
  );
}
