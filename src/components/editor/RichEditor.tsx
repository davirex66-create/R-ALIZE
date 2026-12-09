"use client";

import { useEditor, EditorContent, type Editor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Image from "@tiptap/extension-image";
import { TableKit } from "@tiptap/extension-table";
import { Placeholder } from "@tiptap/extensions";
import Youtube from "@tiptap/extension-youtube";
import Superscript from "@tiptap/extension-superscript";
import { useRef } from "react";
import {
  Bold, Code2, Heading2, Heading3, ImageIcon, Italic, Link2, List, ListOrdered, Minus, Quote, Redo2, Superscript as SupIcon,
  Table2, Underline as UnderlineIcon, Undo2, Video,
} from "lucide-react";
import { uploadImageAction } from "@/app/actions/posts";
import { useI18n } from "../I18nProvider";

export function RichEditor({ initialHtml, onChange, onFootnote, placeholder }: { initialHtml: string; onChange: (html: string, text: string) => void; onFootnote: () => number; placeholder: string }) {
  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({
        heading: { levels: [2, 3] },
        link: { openOnClick: false, autolink: true, protocols: ["https", "http", "mailto"], HTMLAttributes: { rel: "nofollow ugc noopener noreferrer" } },
      }),
      Image.configure({ inline: false }),
      TableKit.configure({ table: { resizable: false } }),
      Youtube.configure({ nocookie: true, width: 640, height: 360 }),
      Superscript,
      Placeholder.configure({ placeholder }),
    ],
    content: initialHtml,
    editorProps: { attributes: { class: "tiptap prose-r no-dropcap", "aria-label": placeholder, role: "textbox", "aria-multiline": "true" } },
    onUpdate: ({ editor }) => onChange(editor.getHTML(), editor.getText()),
  });
  return (
    <div className="editor-frame border border-line bg-bg">
      {editor && <Toolbar editor={editor} onFootnote={onFootnote} />}
      <div className="px-4 py-4 sm:px-6">
        <EditorContent editor={editor} />
      </div>
    </div>
  );
}

function Toolbar({ editor, onFootnote }: { editor: Editor; onFootnote: () => number }) {
  const { t } = useI18n();
  const L = t.composer.toolbar;
  const fileRef = useRef<HTMLInputElement>(null);

  const btn = (label: string, icon: React.ReactNode, run: () => void, active = false) => (
    <button
      type="button"
      onMouseDown={(e) => e.preventDefault()}
      onClick={run}
      aria-label={label}
      title={label}
      aria-pressed={active}
      className={`flex h-8 w-8 items-center justify-center ${active ? "bg-fg text-bg" : "text-fg-2 hover:bg-bg-2 hover:text-fg"}`}
    >
      {icon}
    </button>
  );
  const sep = <span className="mx-1 h-5 w-px bg-line" aria-hidden="true" />;

  const addLink = () => {
    const prev = editor.getAttributes("link").href as string | undefined;
    const url = window.prompt(t.composer.linkPrompt, prev ?? "https://");
    if (url === null) return;
    if (url === "") return editor.chain().focus().unsetLink().run();
    if (!/^(https?:\/\/|mailto:)/i.test(url)) return;
    editor.chain().focus().extendMarkRange("link").setLink({ href: url }).run();
  };
  const addImage = () => {
    const url = window.prompt(t.composer.imageUrlPrompt, "");
    if (url === null) return;
    if (url === "") return fileRef.current?.click();
    if (url.startsWith("https://")) editor.chain().focus().setImage({ src: url }).run();
  };
  const onFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    const fd = new FormData();
    fd.set("file", f);
    const r = await uploadImageAction(fd);
    if (r.url) editor.chain().focus().setImage({ src: r.url, alt: f.name.replace(/\.[^.]+$/, "") }).run();
    else alert(r.error);
    e.target.value = "";
  };
  const addVideo = () => {
    const url = window.prompt(t.composer.videoPrompt, "https://www.youtube.com/watch?v=");
    if (url) editor.commands.setYoutubeVideo({ src: url });
  };
  const footnote = () => {
    const n = onFootnote();
    editor.chain().focus().insertContent({ type: "text", text: `[${n}]`, marks: [{ type: "superscript" }] }).insertContent(" ").run();
  };

  return (
    <div role="toolbar" aria-label="Formato" className="sticky top-0 z-10 flex flex-wrap items-center gap-0.5 border-b border-line bg-bg px-2 py-1">
      {btn(L.bold, <Bold size={15} />, () => editor.chain().focus().toggleBold().run(), editor.isActive("bold"))}
      {btn(L.italic, <Italic size={15} />, () => editor.chain().focus().toggleItalic().run(), editor.isActive("italic"))}
      {btn(L.underline, <UnderlineIcon size={15} />, () => editor.chain().focus().toggleUnderline().run(), editor.isActive("underline"))}
      {sep}
      {btn(L.h2, <Heading2 size={15} />, () => editor.chain().focus().toggleHeading({ level: 2 }).run(), editor.isActive("heading", { level: 2 }))}
      {btn(L.h3, <Heading3 size={15} />, () => editor.chain().focus().toggleHeading({ level: 3 }).run(), editor.isActive("heading", { level: 3 }))}
      {btn(L.bullet, <List size={15} />, () => editor.chain().focus().toggleBulletList().run(), editor.isActive("bulletList"))}
      {btn(L.ordered, <ListOrdered size={15} />, () => editor.chain().focus().toggleOrderedList().run(), editor.isActive("orderedList"))}
      {btn(L.quote, <Quote size={15} />, () => editor.chain().focus().toggleBlockquote().run(), editor.isActive("blockquote"))}
      {btn(L.code, <Code2 size={15} />, () => editor.chain().focus().toggleCodeBlock().run(), editor.isActive("codeBlock"))}
      {btn(L.hr, <Minus size={15} />, () => editor.chain().focus().setHorizontalRule().run())}
      {sep}
      {btn(L.link, <Link2 size={15} />, addLink, editor.isActive("link"))}
      {btn(L.image, <ImageIcon size={15} />, addImage)}
      {btn(L.video, <Video size={15} />, addVideo)}
      {btn(L.table, <Table2 size={15} />, () => editor.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run())}
      {btn(L.footnote, <SupIcon size={15} />, footnote)}
      {sep}
      {btn(L.undo, <Undo2 size={15} />, () => editor.chain().focus().undo().run())}
      {btn(L.redo, <Redo2 size={15} />, () => editor.chain().focus().redo().run())}
      {editor.isActive("table") && (
        <span className="ml-2 flex gap-1 font-mono text-[0.625rem]">
          <button type="button" className="btn btn-sm !min-h-6 !px-1.5" onClick={() => editor.chain().focus().addRowAfter().run()}>
            +row
          </button>
          <button type="button" className="btn btn-sm !min-h-6 !px-1.5" onClick={() => editor.chain().focus().addColumnAfter().run()}>
            +col
          </button>
          <button type="button" className="btn btn-sm !min-h-6 !px-1.5" onClick={() => editor.chain().focus().deleteTable().run()}>
            ×table
          </button>
        </span>
      )}
      <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/gif,image/webp" className="hidden" onChange={onFile} />
    </div>
  );
}
