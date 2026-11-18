import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { addFavorite, loadFavorites, mergeGuestFavorites, removeFavorite } from '../lib/favorites'
import { useReports } from './ReportsContext'
import { useToast } from './ToastContext'
import { tapWarning } from '../lib/haptics'

type FavoritesValue = {
  // Ids of saved reports, newest first.
  favorites: string[]
  isFavorite: (id: string) => boolean
  toggleFavorite: (id: string) => void
  // False until the first read finishes. The Favorites screen uses it so an
  // empty state does not flash before the saved list arrives.
  ready: boolean
}

const FavoritesContext = createContext<FavoritesValue | null>(null)

export function FavoritesProvider({ children }: { children: ReactNode }) {
  const { userId } = useReports()
  const { showToast } = useToast()
  const [favorites, setFavorites] = useState<string[]>([])
  const [ready, setReady] = useState(false)

  // Re-reads whenever the account changes, which covers the cold start and
  // someone logging in on top of a guest session. The merge runs first so
  // the load that follows already includes whatever was hearted as a guest.
  useEffect(() => {
    let active = true
    setReady(false)
    const sync = async () => {
      try {
        if (userId) await mergeGuestFavorites(userId)
        const ids = await loadFavorites(userId)
        if (active) setFavorites(ids)
      } catch {
        // A failed read is an empty list, not a broken screen. The hearts
        // just show unsaved until the next refresh.
        if (active) setFavorites([])
      } finally {
        if (active) setReady(true)
      }
    }
    void sync()
    return () => { active = false }
  }, [userId])

  // Optimistic. The heart fills on the tap rather than after a round trip,
  // and goes back if the write fails, so the screen never claims something
  // was saved when it was not.
  const toggleFavorite = useCallback((id: string) => {
    const saved = favorites.includes(id)
    setFavorites((current) =>
      saved ? current.filter((x) => x !== id) : [id, ...current.filter((x) => x !== id)]
    )

    const write = saved ? removeFavorite(userId, id) : addFavorite(userId, id)
    write.catch(() => {
      setFavorites((current) =>
        saved ? [id, ...current.filter((x) => x !== id)] : current.filter((x) => x !== id)
      )
      tapWarning()
      showToast(saved ? 'Could not remove that' : 'Could not save that')
    })
  }, [favorites, userId, showToast])

  const isFavorite = useCallback((id: string) => favorites.includes(id), [favorites])

  return (
    <FavoritesContext.Provider value={{ favorites, isFavorite, toggleFavorite, ready }}>
      {children}
    </FavoritesContext.Provider>
  )
}

export function useFavorites() {
  const value = useContext(FavoritesContext)
  if (!value) throw new Error('useFavorites must be used inside FavoritesProvider')
  return value
}
