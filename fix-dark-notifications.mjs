import { readFileSync, writeFileSync, existsSync } from 'node:fs';

const FILE = 'src/knots-theme.css';
if (!existsSync(FILE)) { console.error('Cannot find ' + FILE + ' - run this from the project root.'); process.exit(1); }

const START = '/* ORDRI-DARK-FIX START */';
const END = '/* ORDRI-DARK-FIX END */';

const css = `${START}
/* ---------- Notifications: uniform spacing + read/unread color coding ---------- */
.notification-list .notification{
  display:flex !important;flex-direction:row !important;
  justify-content:flex-start !important;align-items:flex-start !important;
  gap:14px;padding:16px 18px !important;margin:0 0 8px;
  border:1px solid var(--line);border-left:4px solid transparent;
  opacity:1 !important;text-align:left;
}
.notification-list .notification>div{flex:1;min-width:0;text-align:left}
.notification-list .notification b{display:block;font-size:15px;line-height:1.35;margin:0 0 4px}
.notification-list .notification p{margin:0 0 6px;font-size:14px;line-height:1.5}
.notification-list .notification small{display:block;font-size:12px}
.notification-list .notification .n-dot{width:10px;height:10px;margin-top:6px;border-radius:50%;flex:none;visibility:visible}

/* UNREAD - tinted, accent bar, bold */
.notification-list .notification.unread{background:#fbeeea;border-left-color:#c9847d;cursor:pointer}
.notification-list .notification.unread b{font-weight:700;color:#1f1f1f}
.notification-list .notification.unread p{color:#2c2c2c}
.notification-list .notification.unread small{color:#6b5a55}
.notification-list .notification.unread .n-dot{background:#c9847d}
/* READ - plain, muted */
.notification-list .notification.read{background:transparent;border-left-color:var(--line)}
.notification-list .notification.read b{font-weight:500;color:#555}
.notification-list .notification.read p{color:#666}
.notification-list .notification.read small{color:#888}
.notification-list .notification.read .n-dot{background:#bdb7b0}

[data-theme="dark"] .notification-list .notification.unread{background:#33231f;border-left-color:#ff9f93}
[data-theme="dark"] .notification-list .notification.unread b{color:#ffffff}
[data-theme="dark"] .notification-list .notification.unread p{color:#f0ebe6}
[data-theme="dark"] .notification-list .notification.unread small{color:#e0c3bd}
[data-theme="dark"] .notification-list .notification.unread .n-dot{background:#ff9f93}
[data-theme="dark"] .notification-list .notification.read{background:#1e1e1e;border-left-color:#3a3a3a}
[data-theme="dark"] .notification-list .notification.read b{color:#cfc9c2}
[data-theme="dark"] .notification-list .notification.read p{color:#b5afa8}
[data-theme="dark"] .notification-list .notification.read small{color:#9a948d}
[data-theme="dark"] .notification-list .notification.read .n-dot{background:#555}

/* ---------- Dark mode: force every text color to be readable ---------- */
[data-theme="dark"]{--bs-body-color:#f2efeb;--bs-body-bg:#141414;--bs-border-color:#363636}
[data-theme="dark"] body,
[data-theme="dark"] h1,[data-theme="dark"] h2,[data-theme="dark"] h3,[data-theme="dark"] h4,[data-theme="dark"] h5,[data-theme="dark"] h6,
[data-theme="dark"] b,[data-theme="dark"] strong,[data-theme="dark"] label,[data-theme="dark"] td,[data-theme="dark"] th,
[data-theme="dark"] .brand,[data-theme="dark"] .brand b,
[data-theme="dark"] .admin-side-head b,[data-theme="dark"] .admin-heading h1,[data-theme="dark"] .auth-form h1,[data-theme="dark"] .auth-art h2,
[data-theme="dark"] .product-card b,[data-theme="dark"] .product-card span,[data-theme="dark"] .product-info>b,[data-theme="dark"] .product-info strong,
[data-theme="dark"] .category-card b,[data-theme="dark"] .summary-item .grow b,[data-theme="dark"] .summary-item .grow strong,
[data-theme="dark"] .manage-row .grow b,[data-theme="dark"] .manage-row>b,[data-theme="dark"] .option-choice .grow b,[data-theme="dark"] .option-choice strong,
[data-theme="dark"] .custom-summary>p b,[data-theme="dark"] .summary-lines>div b,[data-theme="dark"] .total-line b,
[data-theme="dark"] .stat-card b,[data-theme="dark"] .kpi-value,[data-theme="dark"] .sales-readout b,[data-theme="dark"] .sales-readout h3,
[data-theme="dark"] .admin-tile,[data-theme="dark"] .text-link,[data-theme="dark"] .auth-switch button,[data-theme="dark"] .checkline,
[data-theme="dark"] .order-detail p,[data-theme="dark"] .order-item,[data-theme="dark"] .thread-main b,[data-theme="dark"] .inbox-head b,
[data-theme="dark"] .availability-large,[data-theme="dark"] .availability-panel h3,[data-theme="dark"] .modal-heading h3,
[data-theme="dark"] .notif-head h3,[data-theme="dark"] .orders-table-wrap h3,[data-theme="dark"] .contact-strip b,
[data-theme="dark"] .qty-control b,[data-theme="dark"] .qty-control button,[data-theme="dark"] .acct-menu>button,[data-theme="dark"] .acct-head b,
[data-theme="dark"] .icon-btn,[data-theme="dark"] .mobile-menu,[data-theme="dark"] .chat-body,[data-theme="dark"] .msg.them .msg-bubble,
[data-theme="dark"] .faq-choice,[data-theme="dark"] .chat-more,[data-theme="dark"] .order-context,[data-theme="dark"] .order-context button{color:#f2efeb !important}

[data-theme="dark"] p,
[data-theme="dark"] small,[data-theme="dark"] .muted,[data-theme="dark"] .eyebrow,[data-theme="dark"] .brand small,
[data-theme="dark"] .category-card i,[data-theme="dark"] .product-card small,[data-theme="dark"] .product-info small,[data-theme="dark"] .product-info p,
[data-theme="dark"] .summary-item .grow small,[data-theme="dark"] .option-choice .grow small,[data-theme="dark"] .manage-row .grow small,
[data-theme="dark"] .stat-card small,[data-theme="dark"] .kpi-label,[data-theme="dark"] .kpi-note,[data-theme="dark"] .admin-tile small,
[data-theme="dark"] .panel-heading small,[data-theme="dark"] .table thead th,[data-theme="dark"] .filter-static,[data-theme="dark"] .admin-count .muted,
[data-theme="dark"] .thread-main small,[data-theme="dark"] .thread-time,[data-theme="dark"] .inbox-head small,[data-theme="dark"] .msg small,[data-theme="dark"] .msg-empty,
[data-theme="dark"] .live-sub small,[data-theme="dark"] .chat-quick-label,[data-theme="dark"] .msg-order,[data-theme="dark"] .acct-head small,
[data-theme="dark"] .sales-legend,[data-theme="dark"] .sales-readout small,[data-theme="dark"] .side-availability,[data-theme="dark"] .footer-contact li span,
[data-theme="dark"] .preview-card .meta small,[data-theme="dark"] .contact-strip p,[data-theme="dark"] .empty-state p,[data-theme="dark"] .hint{color:#c9c3bb !important}

[data-theme="dark"] .sales-axis text,[data-theme="dark"] .sales-empty{fill:#c9c3bb !important}
[data-theme="dark"] .sales-grid line{stroke:#363636 !important}
[data-theme="dark"] .sales-bar{fill:#f2efeb !important}
[data-theme="dark"] .field .form-control,[data-theme="dark"] .field .form-select,[data-theme="dark"] .form-control,[data-theme="dark"] .form-select,
[data-theme="dark"] textarea,[data-theme="dark"] input,[data-theme="dark"] select{background:#1a1a1a !important;color:#f2efeb !important;border-color:#454545 !important}
[data-theme="dark"] ::placeholder{color:#8f8a84 !important;opacity:1}
[data-theme="dark"] option{background:#1a1a1a;color:#f2efeb}
[data-theme="dark"] .field-error{color:#ff9c94 !important}
[data-theme="dark"] .stock-tag{color:#ff9c94 !important}

/* statuses stay readable on dark */
[data-theme="dark"] .status{filter:none}
[data-theme="dark"] .status.pending{background:#4a3d1c;color:#ffd98a !important}
[data-theme="dark"] .status.approved{background:#1f4029;color:#9be3ad !important}
[data-theme="dark"] .status.disapproved{background:#4a2321;color:#ffaaa3 !important}
[data-theme="dark"] .status.preparing{background:#1f3550;color:#9fc8ff !important}
[data-theme="dark"] .status.completed{background:#1c4a35;color:#8ff0bd !important}
[data-theme="dark"] .status.cancelled{background:#3a3a3a;color:#d6d6d6 !important}
[data-theme="dark"] .status.admin{background:#1f4029;color:#9be3ad !important}
[data-theme="dark"] .status.customer{background:#3d3524;color:#ffd98a !important}

/* buttons on dark: light fill = dark text, always */
[data-theme="dark"] .btn-green,[data-theme="dark"] .floating-cart,[data-theme="dark"] .chat-launch,[data-theme="dark"] .chat-launch *,
[data-theme="dark"] .filter-pills button.selected,[data-theme="dark"] .notif-tabs button.on,[data-theme="dark"] .side-link.active,[data-theme="dark"] .side-link.active *,
[data-theme="dark"] .msg.me .msg-bubble,[data-theme="dark"] .chat-bubble.mine,[data-theme="dark"] .product-info .text-link,[data-theme="dark"] .btn-outline-green:hover{background-color:#f2efeb;color:#141414 !important}
[data-theme="dark"] .btn-green:hover{background:#1a1a1a;color:#f2efeb !important}
[data-theme="dark"] .btn-outline-green{color:#f2efeb !important;border-color:#f2efeb}
[data-theme="dark"] .btn-outline-danger{color:#ff9c94 !important;border-color:#ff9c94}
[data-theme="dark"] .chat-head,[data-theme="dark"] .chat-head *{background:#2a2a2a;color:#f2efeb !important}
[data-theme="dark"] .notif-tabs button{color:#f2efeb}
[data-theme="dark"] .notif-tabs button.on{color:#141414 !important}
[data-theme="dark"] .footer a,[data-theme="dark"] .footer h4{color:#fff !important}
${END}
`;

let src = readFileSync(FILE, 'utf8');
const a = src.indexOf(START), b = src.indexOf(END);
if (a !== -1 && b !== -1) src = src.slice(0, a).trimEnd() + '\n\n' + src.slice(b + END.length).trimStart();
writeFileSync(FILE + '.pre-dark-fix.bak', readFileSync(FILE));
writeFileSync(FILE, src.trimEnd() + '\n\n' + css);
console.log('Done. Backup saved as ' + FILE + '.pre-dark-fix.bak. Hard refresh (Ctrl+Shift+R).');