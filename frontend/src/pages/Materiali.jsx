import React, { useCallback, useEffect, useRef, useState } from "react";
import { api, ASSETS } from "@/lib/api";
import { toast } from "sonner";
import { Link } from "react-router-dom";
import { Upload, FileText, Trash2, Loader2 } from "lucide-react";

export default function Materiali() {
  const [docs, setDocs] = useState([]);
  const [courses, setCourses] = useState([]);
  const [selectedCourse, setSelectedCourse] = useState("");
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef();

  const load = useCallback(async () => {
    const [d, c] = await Promise.all([api.get("/documents"), api.get("/courses")]);
    setDocs(d.data); setCourses(c.data);
  }, []);

  useEffect(() => { load(); }, [load]);

  const handleFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const fd = new FormData();
    fd.append("file", file);
    if (selectedCourse) fd.append("course_id", selectedCourse);
    fd.append("title", file.name);
    setUploading(true);
    try {
      const res = await api.post("/documents/upload", fd, { headers: { "Content-Type": "multipart/form-data" } });
      toast.success("Riassunto generato!");
      setDocs([res.data, ...docs]);
    } catch (err) {
      toast.error(err?.response?.data?.detail || "Errore upload");
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm("Eliminare questo documento?")) return;
    await api.delete(`/documents/${id}`);
    setDocs(docs.filter((d) => d.id !== id));
    toast.success("Eliminato");
  };

  const courseById = (id) => courses.find((c) => c.id === id);

  return (
    <div className="space-y-8 animate-fade-up" data-testid="materiali-page">
      <header className="flex items-end justify-between gap-4 flex-wrap">
        <div>
          <div className="text-sm text-[#5C6658] mb-1 font-semibold uppercase tracking-wider">I tuoi appunti</div>
          <h1 className="font-display font-extrabold text-4xl sm:text-5xl text-leaf-700">Materiali</h1>
          <p className="mt-2 text-[#5C6658] max-w-xl">Carica PDF, DOCX o TXT. L'AI genererà un riassunto strutturato e estrarrà gli argomenti chiave.</p>
        </div>
        <img src={ASSETS.frog} alt="" className="w-24 animate-float"/>
      </header>

      <div className="card-bio p-7" data-testid="upload-card">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
          <select value={selectedCourse} onChange={(e) => setSelectedCourse(e.target.value)}
            className="px-4 py-3 rounded-2xl border border-[#E5E0D8] bg-sand-50 md:col-span-1" data-testid="upload-course-select">
            <option value="">Nessun corso</option>
            {courses.map((c) => (<option key={c.id} value={c.id}>{c.name}</option>))}
          </select>
          <label className="md:col-span-2 cursor-pointer border-2 border-dashed border-leaf-200 rounded-2xl px-6 py-8 flex items-center justify-center gap-3 bg-leaf-50/50 hover:bg-leaf-50 transition-colors">
            {uploading ? (
              <><Loader2 className="w-5 h-5 animate-spin text-leaf-600"/><span className="font-semibold text-leaf-700">Generazione riassunto in corso...</span></>
            ) : (
              <><Upload className="w-5 h-5 text-leaf-600"/><span className="font-semibold text-leaf-700">Trascina o seleziona PDF / DOCX / TXT</span></>
            )}
            <input ref={fileRef} type="file" accept=".pdf,.docx,.txt,.md" className="hidden" onChange={handleFile} disabled={uploading} data-testid="upload-file-input"/>
          </label>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
        {docs.length === 0 && (
          <div className="col-span-full card-bio p-10 flex flex-col items-center text-center">
            <img src={ASSETS.fox} alt="" className="w-32 mb-3 animate-float"/>
            <div className="font-display font-bold text-leaf-700 text-xl">Nessun materiale caricato</div>
            <div className="text-sm text-[#5C6658] mt-1">Inizia caricando il primo PDF di appunti.</div>
          </div>
        )}
        {docs.map((d) => {
          const c = courseById(d.course_id);
          return (
            <Link key={d.id} to={`/materiali/${d.id}`} className="card-bio p-6 group block relative" data-testid={`doc-card-${d.id}`}>
              {c && <div className="absolute top-0 left-0 right-0 h-1.5" style={{ background: c.color }}/>}
              <FileText className="w-7 h-7 text-leaf-600 mb-3"/>
              <div className="font-display font-bold text-lg text-leaf-700 line-clamp-2">{d.title}</div>
              <div className="text-xs text-[#5C6658] mt-1">{c?.name || "Senza corso"}</div>
              <div className="text-xs text-[#5C6658] mt-2">{new Date(d.created_at).toLocaleDateString("it-IT")}</div>
              <button onClick={(e) => { e.preventDefault(); handleDelete(d.id); }} className="mt-3 text-xs text-clay-500 hover:text-clay-600 inline-flex items-center gap-1" data-testid={`delete-doc-${d.id}`}>
                <Trash2 className="w-3.5 h-3.5"/> Elimina
              </button>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
