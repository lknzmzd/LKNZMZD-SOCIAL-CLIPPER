const lib = require('lucide');
const fs = require('node:fs');
const names =
  'Layers LayoutGrid Rows3 Globe Highlighter Lightbulb Newspaper Star FolderPlus Folder Plus Search Ellipsis ArrowUpDown ChevronDown ChevronRight ChevronLeft Check X Settings SlidersHorizontal SquarePen CalendarDays CalendarPlus Library PanelLeft Menu ArrowUpRight ArrowRight ExternalLink Link2 Copy Trash2 Pencil Download Sparkles Bookmark Save CornerDownRight Paperclip CircleCheck CheckCheck Send Unplug CircleHelp Cloud Upload CloudCheck Grid2x2 PanelTop FileText NotepadText Quote ChevronUp ListFilter ArrowLeft Clock RotateCcw List CalendarCheck FilePenLine Tags Archive BookOpen SquareArrowOutUpRight'.split(
    ' ',
  );
const icons = {};
for (const name of names)
  icons[name] = lib[name]
    .map(
      ([el, a]) =>
        '<' +
        el +
        ' ' +
        Object.entries(a)
          .map(([k, v]) => k + '="' + v + '"')
          .join(' ') +
        '/>',
    )
    .join('');
fs.writeFileSync(
  'extensions/chrome/icons.js',
  '// Lucide icons, license included in assets\nconst icons = ' + JSON.stringify(icons, null, 2) + ';\n',
);
