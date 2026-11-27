import { createContext, useCallback, useContext, useRef, useState, ReactNode } from 'react'
import { Animated, StyleSheet, Text, TouchableOpacity, View } from 'react-native'
import { colors } from '../theme/colors'

// Lightweight toast so actions confirm themselves instead of happening silently.
// An action turns the toast from a notice into a way out of something, which
// is what lets a destructive action be reversible instead of confirmed up
// front. A toast carrying one stays up longer, because two seconds is not
// enough time to read it, decide, and reach for it.
export type ToastAction = {
  label: string
  onPress: () => void
}

type ToastContextType = {
  showToast: (message: string, action?: ToastAction) => void
}

const ToastContext = createContext<ToastContextType | null>(null)

export function ToastProvider({ children }: { children: ReactNode }) {
  const [message, setMessage] = useState('')
  const [action, setAction] = useState<ToastAction | null>(null)
  const opacity = useRef(new Animated.Value(0)).current
  const translateY = useRef(new Animated.Value(20)).current
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const showToast = useCallback(
    (text: string, next?: ToastAction) => {
      if (timer.current) clearTimeout(timer.current)
      setMessage(text)
      setAction(next ?? null)

      Animated.parallel([
        Animated.timing(opacity, {
          toValue: 1,
          duration: 180,
          useNativeDriver: true,
        }),
        Animated.spring(translateY, {
          toValue: 0,
          damping: 18,
          stiffness: 180,
          useNativeDriver: true,
        }),
      ]).start()

      timer.current = setTimeout(() => {
        Animated.parallel([
          Animated.timing(opacity, {
            toValue: 0,
            duration: 220,
            useNativeDriver: true,
          }),
          Animated.timing(translateY, {
            toValue: 20,
            duration: 220,
            useNativeDriver: true,
          }),
        ]).start(() => {
          setMessage('')
          setAction(null)
        })
      }, next ? 5200 : 2200)
    },
    [opacity, translateY]
  )

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      {/* box-none so the toast itself can be tapped when it carries an
          action, while the rest of the layer stays see-through to touch. */}
      {message ? (
        <View style={styles.layer} pointerEvents="box-none">
          <Animated.View style={[styles.toast, { opacity, transform: [{ translateY }] }]}>
            <Text style={styles.text}>{message}</Text>
            {action ? (
              <TouchableOpacity
                onPress={() => {
                  if (timer.current) clearTimeout(timer.current)
                  action.onPress()
                  setMessage('')
                  setAction(null)
                }}
                hitSlop={10}
                accessibilityRole="button"
              >
                <Text style={styles.action}>{action.label}</Text>
              </TouchableOpacity>
            ) : null}
          </Animated.View>
        </View>
      ) : null}
    </ToastContext.Provider>
  )
}

export function useToast() {
  const context = useContext(ToastContext)
  if (!context) {
    throw new Error('useToast must be used inside a ToastProvider')
  }
  return context
}

const styles = StyleSheet.create({
  layer: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 96,
    alignItems: 'center',
  },
  toast: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    backgroundColor: colors.navy,
    borderRadius: 10,
    paddingHorizontal: 18,
    paddingVertical: 12,
    maxWidth: 360,
    shadowColor: '#0B1220',
    shadowOpacity: 0.25,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
  },
  text: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
    flexShrink: 1,
  },
  action: {
    color: colors.marker,
    fontSize: 14,
    fontWeight: '700',
  },
})