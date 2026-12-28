/* SAMPLE knowledge base for the POC only.
   In production Aimee answers from the real knowledge base; none of this ships. */
window.SYSTEMS = {
  orion: { id: 'orion', name: 'Orion 2', team: 'Orion team',
    modules: [
      { name: 'Cases', kw: ['case', 'matter', 'instruction'] },
      { name: 'Client records', kw: ['client', 'contact', 'record', 'kyc'] },
      { name: 'Documents', kw: ['document', 'upload', 'template', 'letter', 'pdf'] },
      { name: 'Reporting', kw: ['report', 'export', 'dashboard', 'csv', 'excel'] },
      { name: 'Users and permissions', kw: ['permission', 'access', 'role', 'login', 'user'] },
      { name: 'Notifications', kw: ['email', 'notification', 'alert', 'reminder'] }
    ],
    known: [{ kw: ['export', 'csv', 'excel'], text: 'Orion 2 can already export a case list to CSV from Reporting.' }] },
  tcms: { id: 'tcms', name: 'TCMS', team: 'TCMS team',
    modules: [
      { name: 'Dashboard', kw: ['dashboard', 'home', 'overview'] },
      { name: 'Records', kw: ['record', 'entry', 'field', 'form'] },
      { name: 'Workflow', kw: ['workflow', 'approval', 'approve', 'task', 'assign'] },
      { name: 'Reporting', kw: ['report', 'export', 'csv', 'excel'] },
      { name: 'Admin', kw: ['admin', 'permission', 'role', 'user', 'access'] }
    ],
    known: [{ kw: ['reminder', 'notification'], text: 'TCMS already sends reminders for tasks due within 48 hours.' }] },
  portal: { id: 'portal', name: 'Client Portal', team: 'Client Portal team',
    modules: [
      { name: 'Sign in and access', kw: ['login', 'sign in', 'password', 'access', 'mfa'] },
      { name: 'Documents', kw: ['document', 'upload', 'download', 'pdf'] },
      { name: 'Messages', kw: ['message', 'chat', 'email'] },
      { name: 'Dashboard', kw: ['dashboard', 'summary', 'overview'] },
      { name: 'Notifications', kw: ['notification', 'alert', 'reminder'] }
    ],
    known: [{ kw: ['password', 'reset', 'forgot'], text: 'Client Portal has a self-service password reset on the sign-in page.' }] },
  aiq: { id: 'aiq', name: 'AIQ', team: 'AIQ team',
    modules: [
      { name: 'Search and answers', kw: ['search', 'answer', 'ask', 'question'] },
      { name: 'Sources', kw: ['source', 'citation', 'document'] },
      { name: 'Feedback', kw: ['feedback', 'rating', 'thumbs'] },
      { name: 'Admin', kw: ['admin', 'permission', 'role', 'user'] }
    ],
    known: [{ kw: ['citation', 'cite'], text: 'AIQ answers already show the source documents underneath each answer.' }] },
  other: { id: 'other', name: 'Others', team: 'Service desk', modules: [], known: [] }
};
