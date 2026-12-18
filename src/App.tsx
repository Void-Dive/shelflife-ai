
import { useEffect, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import AddFoodForm from './components/AddFoodForm'
import AuthForm from './components/AuthForm'
import ScanDateScreen from './components/ScanDateScreen'
import {
  loadFoodItems,
  saveFoodItem,
  updateFoodItem,
  markFoodItemConsumed,
  removeFoodItem,
} from './lib/foodItems'

import { supabase } from './lib/supabase'
import type {
  FoodItemInput,
  FoodItemRecord,
} from './models/foodItem'
import './App.css'

function formatDate(date: string): string {
  return new Date(`${date}T12:00:00`).toLocaleDateString(
    'en-US',
    {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    }
  )
}

function InventoryApp() {
  const [items, setItems] = useState<FoodItemRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [signOutError, setSignOutError] = useState('')
  const [page, setPage] =
    useState<'inventory' | 'add' | 'edit' | 'scan'>('inventory')
  const [confirmedScanDate, setConfirmedScanDate] = useState('')

  const [editingItem, setEditingItem] =
    useState<FoodItemRecord | null>(null)

  const [openMenuId, setOpenMenuId] =
    useState<string | null>(null)

  const [pendingAction, setPendingAction] =
    useState<{
      item: FoodItemRecord
      type: 'consume' | 'remove'
    } | null>(null)

  const [actionBusy, setActionBusy] = useState(false)
  const [actionError, setActionError] = useState('')

  useEffect(() => {
    let cancelled = false

    loadFoodItems()
      .then((loaded) => {
        if (!cancelled) setItems(loaded)
      })
      .catch((cause) => {
        if (!cancelled) {
          setLoadError(
            cause instanceof Error
              ? cause.message
              : 'Could not load inventory.'
          )
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [])

  async function refreshItems() {
    setLoading(true)
    setLoadError('')

    try {
      const loaded = await loadFoodItems()
      setItems(loaded)
    } catch (cause) {
      setLoadError(
        cause instanceof Error
          ? cause.message
          : 'Could not load inventory.'
      )
    } finally {
      setLoading(false)
    }
  }

  async function handleSave(item: FoodItemInput) {
    // A failed save throws and keeps the Add Food form open.
    await saveFoodItem(item)

    // Only leave the form after the database accepts the item.
    setPage('inventory')
    void refreshItems()
  }

  async function handleEditSave(item: FoodItemInput) {
    if (!editingItem) {
      throw new Error('No food item selected for editing.')
    }

    await updateFoodItem(editingItem.id, item)

    setEditingItem(null)
    setPage('inventory')
    void refreshItems()
  }

  function requestItemAction(
    item: FoodItemRecord,
    type: 'consume' | 'remove'
  ) {
    setOpenMenuId(null)
    setActionError('')
    setPendingAction({ item, type })
  }

  function cancelItemAction() {
    if (actionBusy) return

    setPendingAction(null)
    setActionError('')
  }
  
    async function confirmItemAction() {
      if (!pendingAction || actionBusy) return

      setActionBusy(true)
      setActionError('')

      try {
        if (pendingAction.type === 'consume') {
          await markFoodItemConsumed(pendingAction.item)
        } else {
          await removeFoodItem(pendingAction.item.id)
        }

        setPendingAction(null)
        await refreshItems()
      } catch (cause) {
        setActionError(
          cause instanceof Error
            ? cause.message
            : 'Could not complete the action. Please try again.'
        )
      } finally {
        setActionBusy(false)
      }
    }

  async function handleSignOut() {
    setSignOutError('')

    const { error } = await supabase.auth.signOut()

    if (error) {
      setSignOutError(error.message)
    }
  }

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="header-top">
          <span className="brand">ShelfLife AI</span>
          <button
            className="sign-out-button"
            type="button"
            onClick={handleSignOut}
          >
            Sign out
          </button>
        </div>  
        <h1>
          {page === 'add'
            ? 'Add food'
            : page === 'edit'
              ? 'Edit food'
              : page === 'scan'
                ? 'Scan a date'
                : 'Inventory'}
        </h1>
      </header>

      <main className="app-content">
        {signOutError && (
          <p className="field-error" role="alert">
            {signOutError}
          </p>
        )}

          {page === 'add' ? (
            <AddFoodForm
              initialDate={confirmedScanDate}
              onSave={handleSave}
              onCancel={() => setPage('inventory')}
            />
          ) : page === 'edit' && editingItem ? (
            <AddFoodForm
              key={editingItem.id}
              initialItem={editingItem}
              onSave={handleEditSave}
              onCancel={() => {
                setEditingItem(null)
                setPage('inventory')
              }}
            />
          ) : page === 'scan' ? (
            <ScanDateScreen
              onCancel={() => setPage('inventory')}
              onManualEntry={() => {
                setConfirmedScanDate('')
                setPage('add')
              }}
              onDateConfirmed={(date) => {
                setConfirmedScanDate(date)
                setPage('add')
              }}
            />
          ) : (
          <>
            <div className="inventory-heading">
              <div>
                <h2>Your food at a glance</h2>
                <p className="inventory-count" aria-live="polite">
                  {loading
                    ? 'Loading...'
                    : `${items.length} ${
                        items.length === 1 ? 'item' : 'items'
                      }`}
                </p>
              </div>
            </div>

            {loading ? (
              <p role="status">Loading inventory...</p>
            ) : loadError ? (
              <section>
                <p className="field-error" role="alert">
                  {loadError}
                </p>
                <button
                  className="secondary-button"
                  type="button"
                  onClick={() => void refreshItems()}
                >
                  Retry loading
                </button>
              </section>
            ) : items.length === 0 ? (
              <section className="empty-state">
                <div className="empty-icon" aria-hidden="true">
                  🥬
                </div>
                <h3>Your inventory is empty</h3>
                <p>
                  Food items you save will appear here,
                  along with their recorded dates.
                </p>
              </section>
            ) : (
              <ul className="inventory-grid">
                {items.map((item) => (
                  <li className="food-card" key={item.id}>
                    <div className="food-icon" aria-hidden="true">
                      ●
                    </div>

                    <div className="food-details">
                      <h3>{item.name}</h3>
                      <p>
                        {item.dateKind}{' '}
                        {formatDate(item.recordedDate)}
                      </p>
                    </div>

                    <span className="sample-badge">
                      {item.quantity}{' '}
                      {item.quantity === 1
                        ? 'item'
                        : 'items'}
                    </span>
                  
                    <div className="item-actions">
                      <button
                        type="button"
                        className="edit-item-button"
                        aria-label={`Edit ${item.name}`}
                        onClick={() => {
                          setOpenMenuId(null)
                          setEditingItem(item)
                          setPage('edit')
                        }}
                      >
                        Edit
                      </button>

                      <button
                        type="button"
                        className="item-menu-trigger"
                        aria-label={`More actions for ${item.name}`}
                        aria-expanded={openMenuId === item.id}
                        aria-controls={`item-actions-${item.id}`}
                        onClick={() =>
                          setOpenMenuId((current) =>
                            current === item.id ? null : item.id
                          )
                        }
                      >
                        ⋮
                      </button>

                      {openMenuId === item.id && (
                        <div
                          id={`item-actions-${item.id}`}
                          className="item-actions-menu"
                        >
                          <button
                            type="button"
                            onClick={() => requestItemAction(item, 'consume')}
                          >
                            Consume 1
                          </button>

                          <button
                            type="button"
                            className="remove-menu-option"
                            onClick={() => requestItemAction(item, 'remove')}
                          >
                            Remove Item
                          </button>
                        </div>
                      )}
                    </div>

                  </li>
                ))}
              </ul>
            )}

            <div className="inventory-actions">
              <button
                className="primary-button"
                type="button"
                onClick={() => {
                  setConfirmedScanDate('')
                  setPage('add')
                }}
              >
                + Add food
              </button>

              <button
                className="secondary-button"
                type="button"
                onClick={() => setPage('scan')}
              >
                Scan a date
              </button>
            </div>

            <p className="development-note">
              Inventory is saved to Supabase for your
              signed-in account.
            </p>
          </>
        )}

        </main>

        {pendingAction && (
          <div className="action-dialog-backdrop">
            <section
              className="action-dialog"
              role="dialog"
              aria-modal="true"
              aria-labelledby="action-dialog-title"
              aria-describedby="action-dialog-description"
              onKeyDown={(event) => {
                if (event.key === 'Escape') {
                  cancelItemAction()
                }
              }}
            >
              <h2 id="action-dialog-title">
                {pendingAction.type === 'consume'
                  ? 'Consume 1 item?'
                  : 'Remove Item?'}
              </h2>

              <p id="action-dialog-description">
                {pendingAction.type === 'consume'
                  ? `Consume one "${pendingAction.item.name}"? ${
                      pendingAction.item.quantity > 1
                        ? `${pendingAction.item.quantity - 1} will remain in inventory.`
                        : 'This is the last one. It will be removed from active inventory.'
                    }`
                  : `Permanently remove "${pendingAction.item.name}"? This action cannot be undone.`}
              </p>

              {actionError && (
                <p className="field-error" role="alert">
                  {actionError}
                </p>
              )}

              <div className="action-dialog-buttons">
                <button
                  type="button"
                  className="secondary-button"
                  onClick={cancelItemAction}
                  disabled={actionBusy}
                  autoFocus
                >
                  Cancel
                </button>

                <button
                  type="button"
                  className={
                    pendingAction.type === 'remove'
                      ? 'danger-button'
                      : 'primary-button'
                  }
                  onClick={() => void confirmItemAction()}
                  disabled={actionBusy}
                >
                  {actionBusy
                    ? 'Working...'
                    : pendingAction.type === 'consume'
                      ? 'Confirm'
                      : 'Remove'}
                </button>
              </div>
            </section>
          </div>
        )}

      <nav className="bottom-nav" aria-label="App sections">

        <button
          type="button"
          className={page === 'inventory' ? 'active-tab' : ''}
          onClick={() => setPage('inventory')}
        >
          Home
        </button>

        <button
          type="button"
          className={page === 'add' ? 'active-tab' : ''}
          onClick={() => {
            setConfirmedScanDate('')
            setPage('add')
          }}
        >
          Add
        </button>

        <span>Scan</span>
        <span>Soon</span>
      </nav>
    </div>
  )
}

function App() {
  const [session, setSession] = useState<Session | null>(null)
  const [checkingAuth, setCheckingAuth] = useState(true)

  useEffect(() => {
    let active = true

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(
      (_event, nextSession) => {
        if (!active) return

        setSession(nextSession)
        setCheckingAuth(false)
      }
    )

    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (!active) return

        setSession(data.session)
        setCheckingAuth(false)
      })
      .catch(() => {
        if (active) setCheckingAuth(false)
      })

    return () => {
      active = false
      subscription.unsubscribe()
    }
  }, [])

  if (checkingAuth) {
    return (
      <div className="app-shell">
        <main className="app-content">
          <p>Checking your session...</p>
        </main>
      </div>
    )
  }

  if (!session) {
    return (
      <div className="app-shell">
        <header className="app-header">
          <span className="brand">ShelfLife AI</span>
          <h1>Welcome</h1>
        </header>

        <main className="app-content">
          <AuthForm />
        </main>
      </div>
    )
  }

  return <InventoryApp key={session.user.id} />
}

export default App
