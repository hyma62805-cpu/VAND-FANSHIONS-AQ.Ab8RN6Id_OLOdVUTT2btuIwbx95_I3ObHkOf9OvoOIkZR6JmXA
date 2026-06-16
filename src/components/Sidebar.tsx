import React, { useState } from 'react';
import { 
  Hash, Plus, LogOut, Check, ChevronDown, Monitor, 
  Circle, Globe, Terminal, Users, User, ShieldAlert,
  Sparkles, AlignLeft, Edit3, X, HelpCircle
} from 'lucide-react';
import { ChatChannel, UserPresence } from '../types';
import { logoutUser } from '../firebase';

interface SidebarProps {
  currentUser: any;
  userAvatarColor: string;
  channels: ChatChannel[];
  activeChannelId: string | null;
  onSelectChannel: (id: string) => void;
  onAddChannel: (channel: Omit<ChatChannel, 'id' | 'createdAt'>) => Promise<void>;
  presenceList: UserPresence[];
  currentUserPresence: UserPresence | null;
  onUpdatePresence: (fields: Partial<UserPresence>) => Promise<void>;
}

export default function Sidebar({
  currentUser,
  userAvatarColor,
  channels,
  activeChannelId,
  onSelectChannel,
  onAddChannel,
  presenceList,
  currentUserPresence,
  onUpdatePresence,
}: SidebarProps) {
  const [showAddRoomModal, setShowAddRoomModal] = useState(false);
  const [newRoomName, setNewRoomName] = useState('');
  const [newRoomDesc, setNewRoomDesc] = useState('');
  const [newRoomCat, setNewRoomCat] = useState<'General' | 'Tech' | 'Social' | 'Special'>('General');
  
  const [showStatusDropdown, setShowStatusDropdown] = useState(false);
  const [showBioEditModal, setShowBioEditModal] = useState(false);
  const [userBio, setUserBio] = useState(currentUserPresence?.bio || '');

  const [adding, setAdding] = useState(false);

  const handleCreateChannel = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newRoomName.trim() || !newRoomDesc.trim()) return;
    setAdding(true);
    try {
      await onAddChannel({
        name: newRoomName.trim().toLowerCase().replace(/\s+/g, '-'),
        description: newRoomDesc.trim(),
        category: newRoomCat,
        isCustom: true
      });
      setNewRoomName('');
      setNewRoomDesc('');
      setNewRoomCat('General');
      setShowAddRoomModal(false);
    } catch (err) {
      console.error(err);
    } finally {
      setAdding(false);
    }
  };

  const handleSaveBio = async (e: React.FormEvent) => {
    e.preventDefault();
    await onUpdatePresence({ bio: userBio.trim() });
    setShowBioEditModal(false);
  };

  const getStatusColor = (status: 'online' | 'away' | 'offline') => {
    switch (status) {
      case 'online': return 'bg-emerald-500 shadow-[0_0_8px_#10b981]';
      case 'away': return 'bg-amber-500 shadow-[0_0_8px_#f59e0b]';
      case 'offline': return 'bg-slate-600';
    }
  };

  // Group channels by category
  const categories: ('General' | 'Tech' | 'Social' | 'Special')[] = ['General', 'Tech', 'Social', 'Special'];

  return (
    <div id="sidebar-container" className="w-[310px] bg-slate-900 border-r border-slate-800 flex flex-col h-full shrink-0 select-none">
      
      {/* 1. Header Profile & Workspace Status */}
      <div className="p-4 border-b border-slate-800 relative bg-slate-900/60 backdrop-blur-sm">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="relative">
              <div 
                id="current-user-avatar" 
                style={{ backgroundColor: userAvatarColor }}
                className="h-10 w-10 rounded-xl flex items-center justify-center font-bold text-slate-950 text-base shadow-inner antialiased"
              >
                {currentUser?.displayName?.charAt(0).toUpperCase() || 'U'}
              </div>
              <span className={`absolute -bottom-1 -right-1 h-3.5 w-3.5 rounded-full border-2 border-slate-900 ${getStatusColor(currentUserPresence?.status || 'online')}`}></span>
            </div>
            
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-white truncate font-sans">
                {currentUser?.displayName || 'Workstation User'}
              </h3>
              <p className="text-[10px] text-slate-500 truncate font-mono">
                {currentUser?.email || 'offline_node'}
              </p>
            </div>
          </div>

          <div className="flex gap-1.5 shrink-0">
            {/* Status Dropdown Trigger */}
            <div className="relative">
              <button
                id="status-selector-btn"
                onClick={() => setShowStatusDropdown(!showStatusDropdown)}
                className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white transition-colors"
                title="Change status"
              >
                <ChevronDown size={14} />
              </button>

              {showStatusDropdown && (
                <div className="absolute right-0 mt-2 w-40 bg-slate-950 border border-slate-800 rounded-lg shadow-xl py-1 z-50 animate-in fade-in slide-in-from-top-1 duration-100">
                  <p className="px-3 py-1 text-[9px] font-bold text-slate-600 font-mono uppercase tracking-wider">Presence Mode</p>
                  <button
                    onClick={() => { onUpdatePresence({ status: 'online' }); setShowStatusDropdown(false); }}
                    className="w-full px-3 py-1.5 text-xs text-left text-slate-300 hover:bg-slate-800 flex items-center gap-2"
                  >
                    <span className="h-2 w-2 rounded-full bg-emerald-500"></span>
                    <span>Online</span>
                    {currentUserPresence?.status === 'online' && <Check size={12} className="ml-auto text-indigo-400" />}
                  </button>
                  <button
                    onClick={() => { onUpdatePresence({ status: 'away' }); setShowStatusDropdown(false); }}
                    className="w-full px-3 py-1.5 text-xs text-left text-slate-300 hover:bg-slate-800 flex items-center gap-2"
                  >
                    <span className="h-2 w-2 rounded-full bg-amber-500"></span>
                    <span>Away</span>
                    {currentUserPresence?.status === 'away' && <Check size={12} className="ml-auto text-indigo-400" />}
                  </button>
                  <button
                    onClick={() => { onUpdatePresence({ status: 'offline' }); setShowStatusDropdown(false); }}
                    className="w-full px-3 py-1.5 text-xs text-left text-slate-300 hover:bg-slate-800 flex items-center gap-2"
                  >
                    <span className="h-2 w-2 rounded-full bg-slate-600"></span>
                    <span>Invisible</span>
                    {currentUserPresence?.status === 'offline' && <Check size={12} className="ml-auto text-indigo-400" />}
                  </button>
                </div>
              )}
            </div>

            {/* Custom Bio Trigger */}
            <button
              id="edit-bio-btn"
              onClick={() => {
                setUserBio(currentUserPresence?.bio || '');
                setShowBioEditModal(true);
              }}
              className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white transition-colors"
              title="Edit workspace Bio"
            >
              <Edit3 size={14} />
            </button>
          </div>
        </div>

        {/* Display inline current bio if any */}
        {currentUserPresence?.bio && (
          <div className="mt-2 text-[11px] text-indigo-400 italic font-medium px-2 py-1 bg-indigo-950/20 rounded border border-indigo-900/30 line-clamp-1">
            "{currentUserPresence.bio}"
          </div>
        )}
      </div>

      {/* 2. Workspace Navigation Segment - Rooms List */}
      <div className="flex-1 overflow-y-auto px-2 py-4 space-y-6 scrollbar-thin scrollbar-thumb-slate-800">
        
        {/* Rooms Listing by Category */}
        <div className="space-y-4">
          <div className="flex items-center justify-between px-2">
            <span className="text-[10px] font-bold tracking-widest text-slate-500 font-mono uppercase">
              Workspace Rooms
            </span>
            <button
              id="add-room-btn"
              onClick={() => setShowAddRoomModal(true)}
              className="p-1 rounded hover:bg-slate-800 text-slate-400 hover:text-indigo-400 transition-colors"
              title="Create space Channel"
            >
              <Plus size={14} />
            </button>
          </div>

          <div className="space-y-4">
            {categories.map((cat) => {
              const catRooms = channels.filter((r) => r.category === cat);
              if (catRooms.length === 0 && cat !== 'General') return null;

              return (
                <div key={cat} className="space-y-1">
                  <div className="px-2 text-[9px] font-bold text-slate-600 font-mono uppercase tracking-wider">
                    — {cat} Lobbies
                  </div>
                  <div className="space-y-0.5">
                    {catRooms.map((room) => {
                      const isActive = activeChannelId === room.id;
                      return (
                        <button
                          id={`channel-link-${room.id}`}
                          key={room.id}
                          onClick={() => onSelectChannel(room.id)}
                          className={`w-full flex items-center gap-2 px-2 py-1.5 rounded-lg text-left transition-all ${
                            isActive 
                              ? 'bg-indigo-950/40 border border-indigo-800/40 text-white font-semibold' 
                              : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'
                          }`}
                        >
                          <Hash size={14} className={isActive ? 'text-indigo-400' : 'text-slate-500'} />
                          <span className="text-xs truncate">{room.name}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* 3. Directory - User Presence Roster */}
        <div className="space-y-2 border-t border-slate-800 pt-4">
          <div className="flex items-center gap-1.5 px-2">
            <Users size={12} className="text-slate-500" />
            <span className="text-[10px] font-bold tracking-widest text-slate-500 font-mono uppercase">
              Workspace Directory ({presenceList.length})
            </span>
          </div>

          <div className="space-y-1">
            {presenceList.map((userPres) => {
              const isMe = userPres.uid === currentUser?.uid;
              return (
                <div
                  key={userPres.uid}
                  className="group flex flex-col p-1.5 rounded-lg hover:bg-slate-800/30 transition-all text-xs"
                >
                  <div className="flex items-center gap-2">
                    <div className="relative">
                      <div 
                        style={{ backgroundColor: userPres.avatarColor }}
                        className="h-6 w-6 rounded-md flex items-center justify-center font-bold text-slate-950 text-[10px]"
                      >
                        {userPres.displayName?.charAt(0).toUpperCase() || 'U'}
                      </div>
                      <span className={`absolute -bottom-0.5 -right-0.5 h-2 w-2 rounded-full border border-slate-900 ${getStatusColor(userPres.status)}`}></span>
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-slate-300 truncate">
                          {userPres.displayName} {isMe && <span className="text-[8px] text-indigo-400 ml-1 font-mono font-normal tracking-wide">[YOU]</span>}
                        </span>
                      </div>
                      {userPres.bio ? (
                        <p className="text-[10px] text-slate-500 italic truncate" title={userPres.bio}>
                          "{userPres.bio}"
                        </p>
                      ) : (
                        <p className="text-[9px] text-slate-600 font-mono">
                          {userPres.status === 'offline' ? 'inactive' : 'available'}
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

      </div>

      {/* 4. Footer System Bar & Logout */}
      <div className="p-3 bg-slate-950/60 border-t border-slate-800 flex items-center justify-between">
        <div className="flex items-center gap-1.5 text-slate-500 font-mono text-[9px]">
          <Terminal size={10} className="text-indigo-500 anim-pulse" />
          <span>CORE-SYSTEM_OK</span>
        </div>
        <button
          id="logout-btn"
          onClick={() => logoutUser()}
          className="flex items-center gap-1 text-xs text-rose-400 hover:text-rose-300 hover:bg-rose-950/20 px-2 py-1 rounded transition-all cursor-pointer"
        >
          <LogOut size={12} />
          <span>Logout</span>
        </button>
      </div>

      {/* MODAL 1: Create Space Lobby Channel */}
      {showAddRoomModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-xl w-full max-w-sm overflow-hidden animate-in zoom-in-95 duration-150">
            <div className="p-4 border-b border-slate-800 flex justify-between items-center bg-slate-950/40">
              <div className="flex items-center gap-2 text-white">
                <Sparkles size={16} className="text-indigo-400" />
                <h3 className="text-sm font-bold tracking-tight">Create Workspace Lobby</h3>
              </div>
              <button 
                onClick={() => setShowAddRoomModal(false)}
                className="text-slate-400 hover:text-white p-1 rounded hover:bg-slate-800 transition-colors"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleCreateChannel} className="p-4 space-y-4">
              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1 font-mono">Channel Name</label>
                <input
                  id="add-channel-name-input"
                  type="text"
                  required
                  placeholder="e.g. cloud-migration"
                  value={newRoomName}
                  onChange={(e) => setNewRoomName(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg py-2 px-3 text-white text-xs focus:outline-none focus:border-indigo-500"
                />
                <p className="text-[10px] text-slate-500 font-mono mt-1">Converts to lowercase with hyphens automatically.</p>
              </div>

              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1 font-mono">Purpose / Description</label>
                <textarea
                  id="add-channel-desc-input"
                  required
                  rows={2}
                  placeholder="What should people sync on here?"
                  value={newRoomDesc}
                  onChange={(e) => setNewRoomDesc(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg py-2 px-3 text-white text-xs focus:outline-none focus:border-indigo-500 resize-none"
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1 font-mono">Category Layer</label>
                <select
                  id="add-channel-cat-select"
                  value={newRoomCat}
                  onChange={(e: any) => setNewRoomCat(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg py-2 px-3 text-white text-xs focus:outline-none focus:border-indigo-500"
                >
                  <option value="General">General (General topics)</option>
                  <option value="Tech">Tech (Software & Architecture)</option>
                  <option value="Social">Social (Watercooler chats)</option>
                  <option value="Special">Special (Core missions / AI)</option>
                </select>
              </div>

              <button
                id="do-add-channel-btn"
                type="submit"
                disabled={adding}
                className="w-full py-2 bg-indigo-600 hover:bg-indigo-500 active:bg-indigo-700 disabled:opacity-50 font-semibold text-xs text-white rounded-lg transition-colors cursor-pointer"
              >
                {adding ? 'Securing Lobby...' : 'Bootstrap Channel'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: Change User Presence Bio */}
      {showBioEditModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-xl w-full max-w-sm overflow-hidden animate-in zoom-in-95 duration-150">
            <div className="p-4 border-b border-slate-800 flex justify-between items-center bg-slate-950/40">
              <div className="flex items-center gap-2 text-white">
                <AlignLeft size={16} className="text-indigo-400" />
                <h3 className="text-sm font-bold tracking-tight">Set Status Message</h3>
              </div>
              <button 
                onClick={() => setShowBioEditModal(false)}
                className="text-slate-400 hover:text-white p-1 rounded hover:bg-slate-800 transition-colors"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleSaveBio} className="p-4 space-y-4">
              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1.5 font-mono">Custom Workspace Bio</label>
                <textarea
                  id="edit-bio-textarea"
                  rows={3}
                  maxLength={100}
                  placeholder="e.g. Writing Terraform rules... | AFK for sandwich | AI model advisor"
                  value={userBio}
                  onChange={(e) => setUserBio(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg py-2 px-3 text-white text-xs focus:outline-none focus:border-indigo-500 resize-none"
                />
                <div className="flex justify-between text-[9px] text-slate-500 font-mono mt-1">
                  <span>Describe what you're working on today</span>
                  <span>{userBio.length}/100</span>
                </div>
              </div>

              <button
                id="save-bio-submit-btn"
                type="submit"
                className="w-full py-2 bg-indigo-600 hover:bg-indigo-500 active:bg-indigo-700 font-semibold text-xs text-white rounded-lg transition-colors cursor-pointer"
              >
                Sync Status Message
              </button>
            </form>
          </div>
        </div>
      )}

    </div>
  );
}
