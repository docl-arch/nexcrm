import { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import axios from 'axios';
import {
  DndContext,
  closestCorners,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  useDroppable
} from '@dnd-kit/core';
import type { DragEndEvent } from '@dnd-kit/core';
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
  useSortable
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { X, Trash2, User, Calendar } from 'lucide-react';

interface CardData {
  id: string;
  title: string;
  description: string;
  column_id: string;
  related_customer_id?: string | null;
}

interface ColumnData {
  id: string;
  title: string;
  cards: CardData[];
}

interface BoardData {
  id: string;
  name: string;
  columns: ColumnData[];
}

interface Customer {
  id: string;
  company_name: string;
  contact_person: string;
  customer_number: string;
}

const SortableCard = ({ card, onClick, customerName }: { card: CardData; onClick: () => void; customerName?: string }) => {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: card.id });
  
  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
    background: 'rgba(30, 41, 59, 0.9)',
    padding: '16px',
    borderRadius: '8px',
    marginBottom: '8px',
    border: '1px solid rgba(255,255,255,0.1)',
    cursor: 'grab',
    boxShadow: isDragging ? '0 8px 24px rgba(0,0,0,0.5)' : 'none'
  };

  return (
    <div 
      ref={setNodeRef} 
      style={style} 
      {...attributes} 
      {...listeners}
      onClick={(e) => {
        onClick();
      }}
    >
      <h4 style={{ margin: '0 0 4px 0', fontSize: '14px', color: 'var(--text-primary)' }}>{card.title}</h4>
      {card.description && (
        <p style={{ margin: '0 0 8px 0', fontSize: '12px', color: 'var(--text-secondary)', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
          {card.description}
        </p>
      )}
      {customerName && (
        <div style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '11px', color: 'var(--accent-primary)', fontWeight: 500 }}>
          <User size={12} />
          <span>{customerName}</span>
        </div>
      )}
    </div>
  );
};

const KanbanColumn = ({ 
  column, 
  onAddCard, 
  onCardClick,
  customers 
}: { 
  column: ColumnData; 
  onAddCard: (colId: string) => void; 
  onCardClick: (card: CardData) => void;
  customers: Customer[];
}) => {
  const { setNodeRef } = useDroppable({
    id: column.id,
  });

  return (
    <div style={{ flex: 1, minWidth: '300px', background: 'rgba(15, 23, 42, 0.4)', borderRadius: '12px', padding: '16px', border: '1px solid var(--border-color)', display: 'flex', flexDirection: 'column' }}>
      <h3 style={{ marginBottom: '16px', fontSize: '16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        {column.title}
        <span style={{ background: 'rgba(255,255,255,0.1)', padding: '2px 8px', borderRadius: '12px', fontSize: '12px' }}>
          {column.cards.length}
        </span>
      </h3>
      
      <SortableContext items={column.cards.map(c => c.id)} strategy={verticalListSortingStrategy}>
        <div 
          ref={setNodeRef}
          style={{ minHeight: '150px', flex: 1, overflowY: 'auto', maxHeight: 'calc(100vh - 280px)' }}
        >
          {column.cards.map(card => {
            const cust = customers.find(c => c.id === card.related_customer_id);
            const custName = cust ? (cust.company_name || cust.contact_person) : undefined;
            return (
              <SortableCard 
                key={card.id} 
                card={card} 
                onClick={() => onCardClick(card)} 
                customerName={custName}
              />
            );
          })}
        </div>
      </SortableContext>
      <button 
        className="btn btn-secondary" 
        onClick={() => onAddCard(column.id)}
        style={{ width: '100%', marginTop: '8px', padding: '8px', justifyContent: 'center' }}
      >
        + Karte hinzufügen
      </button>
    </div>
  );
};

const KanbanBoard = () => {
  const [board, setBoard] = useState<BoardData | null>(null);
  const [customers, setCustomers] = useState<Customer[]>([]);

  // Add card modal state
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [addColId, setAddColId] = useState('');
  const [cardTitle, setCardTitle] = useState('');
  const [cardDescription, setCardDescription] = useState('');
  const [cardCustomerId, setCardCustomerId] = useState('');

  // Edit card modal state
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [selectedCard, setSelectedCard] = useState<CardData | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [editCustomerId, setEditCustomerId] = useState('');
  const [editColId, setEditColId] = useState('');

  const [saving, setSaving] = useState(false);

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 5,
      },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  useEffect(() => {
    fetchBoard();
    fetchCustomers();
  }, []);

  const fetchBoard = async () => {
    try {
      const res = await axios.get('http://localhost:3001/api/kanban/board');
      setBoard(res.data);
    } catch (e) {
      console.error(e);
    }
  };

  const fetchCustomers = async () => {
    try {
      const res = await axios.get('http://localhost:3001/api/customers');
      setCustomers(res.data);
    } catch (e) {
      console.error(e);
    }
  };

  const handleDragEnd = async (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || !board) return;

    const activeId = active.id as string;
    const overId = over.id as string;

    // Find the column containing the active card
    let activeCard: CardData | undefined;
    let sourceCol: ColumnData | undefined;
    let targetCol: ColumnData | undefined;

    for (const col of board.columns) {
      const card = col.cards.find(c => c.id === activeId);
      if (card) {
        activeCard = card;
        sourceCol = col;
      }
      if (col.id === overId || col.cards.some(c => c.id === overId)) {
        targetCol = col;
      }
    }

    if (!activeCard || !sourceCol || !targetCol) return;

    // If dropped in a different column or different position
    if (sourceCol.id !== targetCol.id || activeId !== overId) {
      try {
        // Move the card to the target column
        await axios.put(`http://localhost:3001/api/kanban/cards/${activeId}`, {
          column_id: targetCol.id
        });
        fetchBoard(); // Reload board to reflect new sorting and cards
      } catch (e) {
        console.error(e);
      }
    }
  };

  const handleOpenAddModal = (colId: string) => {
    setAddColId(colId);
    setCardTitle('');
    setCardDescription('');
    setCardCustomerId('');
    setIsAddModalOpen(true);
  };

  const handleCreateCard = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cardTitle.trim()) return;

    setSaving(true);
    try {
      await axios.post('http://localhost:3001/api/kanban/cards', {
        title: cardTitle,
        description: cardDescription,
        column_id: addColId,
        related_customer_id: cardCustomerId || null
      });
      setIsAddModalOpen(false);
      fetchBoard();
    } catch (e) {
      console.error(e);
      alert('Fehler beim Erstellen der Karte.');
    } finally {
      setSaving(false);
    }
  };

  const handleCardClick = (card: CardData) => {
    setSelectedCard(card);
    setEditTitle(card.title);
    setEditDescription(card.description || '');
    setEditCustomerId(card.related_customer_id || '');
    setEditColId(card.column_id);
    setIsEditModalOpen(true);
  };

  const handleUpdateCard = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCard || !editTitle.trim()) return;

    setSaving(true);
    try {
      await axios.put(`http://localhost:3001/api/kanban/cards/${selectedCard.id}`, {
        title: editTitle,
        description: editDescription,
        related_customer_id: editCustomerId || null,
        column_id: editColId
      });
      setIsEditModalOpen(false);
      fetchBoard();
    } catch (e) {
      console.error(e);
      alert('Fehler beim Aktualisieren der Karte.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteCard = async () => {
    if (!selectedCard) return;
    if (!confirm('Möchten Sie diese Karte wirklich löschen?')) return;

    setSaving(true);
    try {
      await axios.delete(`http://localhost:3001/api/kanban/cards/${selectedCard.id}`);
      setIsEditModalOpen(false);
      fetchBoard();
    } catch (e) {
      console.error(e);
      alert('Fehler beim Löschen der Karte.');
    } finally {
      setSaving(false);
    }
  };

  if (!board) return <div className="animate-fade-in"><p>Lade Kanban Board...</p></div>;

  return (
    <div className="animate-fade-in" style={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
      <div style={{ marginBottom: '24px' }}>
        <h1>{board.name}</h1>
        <p className="page-subtitle">Verwalten Sie Ihre Sales Pipeline via Drag-and-Drop.</p>
      </div>

      <DndContext sensors={sensors} collisionDetection={closestCorners} onDragEnd={handleDragEnd}>
        <div style={{ display: 'flex', gap: '24px', flex: 1, overflowX: 'auto', paddingBottom: '20px', alignItems: 'flex-start' }}>
          {board.columns.map(column => (
            <KanbanColumn 
              key={column.id} 
              column={column} 
              onAddCard={handleOpenAddModal} 
              onCardClick={handleCardClick}
              customers={customers}
            />
          ))}
        </div>
      </DndContext>

      {/* Add Card Modal */}
      {isAddModalOpen && createPortal(
        <div style={{
          position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
          background: 'rgba(15, 23, 42, 0.75)', backdropFilter: 'blur(8px)',
          display: 'flex', justifyContent: 'center', alignItems: 'flex-start',
          paddingTop: '80px', paddingBottom: '80px', overflowY: 'auto', zIndex: 100000
        }}>
          <div className="glass-panel" style={{ width: '100%', maxWidth: '500px', position: 'relative' }}>
            <button 
              onClick={() => setIsAddModalOpen(false)}
              style={{ position: 'absolute', right: '20px', top: '20px', background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-secondary)' }}
            >
              <X size={20} />
            </button>
            <h2 style={{ marginBottom: '24px' }}>Neue Karte hinzufügen</h2>

            <form onSubmit={handleCreateCard}>
              <div className="form-group">
                <label>Titel (z. B. Kunde kontaktieren)</label>
                <input 
                  type="text" 
                  className="form-control" 
                  value={cardTitle} 
                  onChange={e => setCardTitle(e.target.value)} 
                  required 
                />
              </div>

              <div className="form-group">
                <label>Beschreibung / Notizen</label>
                <textarea 
                  className="form-control" 
                  style={{ minHeight: '100px' }}
                  value={cardDescription} 
                  onChange={e => setCardDescription(e.target.value)} 
                />
              </div>

              <div className="form-group">
                <label>Verknüpfter Kunde / Lead</label>
                <select 
                  className="form-control" 
                  value={cardCustomerId} 
                  onChange={e => setCardCustomerId(e.target.value)}
                >
                  <option value="">-- Keiner --</option>
                  {customers.map(c => (
                    <option key={c.id} value={c.id}>
                      {c.company_name || c.contact_person} ({c.customer_number})
                    </option>
                  ))}
                </select>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px', marginTop: '24px' }}>
                <button type="button" className="btn btn-secondary" onClick={() => setIsAddModalOpen(false)}>Abbrechen</button>
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {saving ? 'Erstelle...' : 'Karte hinzufügen'}
                </button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}

      {/* Edit Card Modal */}
      {isEditModalOpen && selectedCard && createPortal(
        <div style={{
          position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
          background: 'rgba(15, 23, 42, 0.75)', backdropFilter: 'blur(8px)',
          display: 'flex', justifyContent: 'center', alignItems: 'flex-start',
          paddingTop: '80px', paddingBottom: '80px', overflowY: 'auto', zIndex: 100000
        }}>
          <div className="glass-panel" style={{ width: '100%', maxWidth: '500px', position: 'relative' }}>
            <button 
              onClick={() => setIsEditModalOpen(false)}
              style={{ position: 'absolute', right: '20px', top: '20px', background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-secondary)' }}
            >
              <X size={20} />
            </button>
            <h2 style={{ marginBottom: '24px' }}>Karte bearbeiten</h2>

            <form onSubmit={handleUpdateCard}>
              <div className="form-group">
                <label>Titel</label>
                <input 
                  type="text" 
                  className="form-control" 
                  value={editTitle} 
                  onChange={e => setEditTitle(e.target.value)} 
                  required 
                />
              </div>

              <div className="form-group">
                <label>Beschreibung / Notizen</label>
                <textarea 
                  className="form-control" 
                  style={{ minHeight: '100px' }}
                  value={editDescription} 
                  onChange={e => setEditDescription(e.target.value)} 
                />
              </div>

              <div className="form-group">
                <label>Verschieben in Spalte</label>
                <select 
                  className="form-control" 
                  value={editColId} 
                  onChange={e => setEditColId(e.target.value)}
                >
                  {board.columns.map(col => (
                    <option key={col.id} value={col.id}>{col.title}</option>
                  ))}
                </select>
              </div>

              <div className="form-group">
                <label>Verknüpfter Kunde / Lead</label>
                <select 
                  className="form-control" 
                  value={editCustomerId} 
                  onChange={e => setEditCustomerId(e.target.value)}
                >
                  <option value="">-- Keiner --</option>
                  {customers.map(c => (
                    <option key={c.id} value={c.id}>
                      {c.company_name || c.contact_person} ({c.customer_number})
                    </option>
                  ))}
                </select>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '24px' }}>
                <button 
                  type="button" 
                  className="btn btn-danger" 
                  onClick={handleDeleteCard}
                  disabled={saving}
                  style={{ display: 'flex', alignItems: 'center', gap: '6px' }}
                >
                  <Trash2 size={16} /> Löschen
                </button>
                
                <div style={{ display: 'flex', gap: '12px' }}>
                  <button type="button" className="btn btn-secondary" onClick={() => setIsEditModalOpen(false)}>Abbrechen</button>
                  <button type="submit" className="btn btn-primary" disabled={saving}>
                    {saving ? 'Speichere...' : 'Änderungen speichern'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
};

export default KanbanBoard;
