import { Plus, X } from 'lucide-react';
import type { ChatState, GroupMember, Person } from '../types';

const initials = (name: string) => name.trim().split(/\\s+/).slice(0, 2).map(part => part[0]?.toUpperCase() ?? '').join('') || '?';
const hasImage = (value: string) => /^https?:|^data:|^blob:/.test(value);

export default function PeopleSettings({
  personA,
  personB,
  groupMembers,
  isGroupChat,
  groupName,
  notificationsEnabled,
  currentChatArchived,
  onUpdatePerson,
  onUpdateConfig,
  onAddGroupMember,
  onUpdateGroupMember,
  onRemoveGroupMember,
}: {
  personA: Person;
  personB: Person;
  groupMembers: GroupMember[];
  isGroupChat: boolean;
  groupName?: string;
  notificationsEnabled?: boolean;
  currentChatArchived?: boolean;
  onUpdatePerson: (person: 'personA' | 'personB', updates: Partial<Person>) => void;
  onUpdateConfig: (updates: Partial<ChatState['config']>) => void;
  onAddGroupMember: () => void;
  onUpdateGroupMember: (id: string, updates: Partial<GroupMember>) => void;
  onRemoveGroupMember: (id: string) => void;
}) {
  return (
    <div className="editor-tab-section people-settings">
      <div className="people-section-heading"><h2>PARTICIPANTS</h2><span className="people-count">{isGroupChat ? groupMembers.length + 2 : 2} people</span></div>
      <div className="people-participant-grid">
        <article className="people-participant-card">
          <div className="people-person-heading">
            <div className="people-avatar" style={{ background: personA.avatarColor }}>{hasImage(personA.avatar) ? <img src={personA.avatar} alt="" /> : initials(personA.name)}</div>
            <div className="people-person-copy"><span>YOU · A</span><b>{personA.name || 'Your name'}</b><small>Your profile</small></div>
          </div>
          <div className="people-field"><label htmlFor="participant-a-name">DISPLAY NAME</label><input id="participant-a-name" aria-label="Participant A name" maxLength={60} value={personA.name} onChange={event => onUpdatePerson('personA', { name: event.target.value, avatar: hasImage(personA.avatar) ? personA.avatar : initials(event.target.value) })}/></div>
          <div className="people-photo-actions">
            <label className="people-upload-button" htmlFor="participant-a-photo">Upload photo</label>
            <input id="participant-a-photo" className="people-file-input" type="file" accept="image/*" onChange={event => { const file = event.target.files?.[0]; if (!file) return; const reader = new FileReader(); reader.onload = () => { if (typeof reader.result === 'string') onUpdatePerson('personA', { avatar: reader.result }); }; reader.readAsDataURL(file); event.target.value = ''; }}/>
            <button type="button" className="people-remove-button" onClick={() => onUpdatePerson('personA', { avatar: initials(personA.name) })}>Remove</button>
          </div>
        </article>
        <article className="people-participant-card">
          <div className="people-person-heading">
            <div className="people-avatar people-avatar-contact" style={{ background: personB.avatarColor }}>{hasImage(personB.avatar) ? <img src={personB.avatar} alt="" /> : initials(personB.name)}</div>
            <div className="people-person-copy"><span>CONTACT · B</span><b>{personB.name || 'Contact name'}</b><small>Chat participant</small></div>
          </div>
          <div className="people-field"><label htmlFor="participant-b-name">CONTACT NAME</label><input id="participant-b-name" aria-label="Participant B name" maxLength={60} value={personB.name} onChange={event => onUpdatePerson('personB', { name: event.target.value, avatar: hasImage(personB.avatar) ? personB.avatar : initials(event.target.value) })}/></div>
          <div className="people-photo-actions">
            <label className="people-upload-button" htmlFor="participant-b-photo">Upload contact photo</label>
            <input id="participant-b-photo" className="people-file-input" type="file" accept="image/*" onChange={event => { const file = event.target.files?.[0]; if (!file) return; const reader = new FileReader(); reader.onload = () => { if (typeof reader.result === 'string') onUpdatePerson('personB', { avatar: reader.result }); }; reader.readAsDataURL(file); event.target.value = ''; }}/>
            <button type="button" className="people-remove-button" onClick={() => onUpdatePerson('personB', { avatar: initials(personB.name) })}>Remove</button>
          </div>
        </article>
      </div>
      <button type="button" className="people-add-participant" onClick={onAddGroupMember} disabled={groupMembers.length >= 6}><Plus size={14}/> Add another participant</button>
      {isGroupChat && <div className="people-group-members">
        <div className="people-field"><label htmlFor="group-name">GROUP NAME</label><input id="group-name" aria-label="Group name" maxLength={60} value={groupName ?? ''} onChange={event => onUpdateConfig({ groupName: event.target.value })} placeholder="e.g. Weekend crew"/></div>
        {groupMembers.map((member, index) => <div className="group-member-row" key={member.id}><div className="avatar-lg" style={{ background: member.avatarColor }}>{initials(member.name)}</div><input aria-label={`Group participant ${index + 1} name`} maxLength={60} value={member.name} onChange={event => onUpdateGroupMember(member.id, { name: event.target.value, avatar: initials(event.target.value) })}/><button aria-label={`Remove group participant ${index + 1}`} onClick={() => onRemoveGroupMember(member.id)}><X size={13}/></button></div>)}
        <button type="button" className="btn group-add-button" onClick={onAddGroupMember} disabled={groupMembers.length >= 6}><Plus size={13}/> Add group participant</button>
        <small className="group-help">Choose a participant as each message sender.</small>
      </div>}
      <div className="people-settings-heading"><h2>CONVERSATION SETTINGS</h2></div>
      <div className="people-settings-card">
        <div className="people-setting-row">
          <div><b>Group conversation</b><small>Enable multiple contacts in this chat</small></div>
          <label className="people-switch"><input type="checkbox" aria-label="Group conversation" checked={isGroupChat} onChange={event => onUpdateConfig({ isGroupChat: event.target.checked, ...(event.target.checked ? { groupName: groupName?.trim() || 'New group' } : {}) })}/><span/></label>
        </div>
        <div className="people-setting-row people-notification-row">
          <div><b>Incoming notifications</b><small>Show banners when you're away</small></div>
          <label className="people-switch"><input type="checkbox" aria-label="Enable simulated notifications" checked={notificationsEnabled !== false} onChange={event => onUpdateConfig({ notificationsEnabled: event.target.checked })}/><span/></label>
          {notificationsEnabled !== false && <p>Only while you're away from this chat.</p>}
        </div>
        <div className="people-setting-row">
          <div><b>Show contact in chat list</b><small>Display this contact in the simulated chat list</small></div>
          <label className="people-switch"><input type="checkbox" aria-label="Show contact in chat list" checked={!currentChatArchived} onChange={event => onUpdateConfig({ currentChatArchived: !event.target.checked })}/><span/></label>
        </div>
      </div>
      <div className="people-save-footer"><span><i/> Changes saved automatically</span></div>
    </div>
  );
}
