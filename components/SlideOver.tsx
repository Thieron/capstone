import { ReactNode, useEffect, useRef, useState } from 'react'
import { Animated, Easing, Modal, Platform, StyleSheet, useWindowDimensions } from 'react-native'
import { colors } from '../theme/colors'

type Props = {
    visible: boolean
    onClose: () => void
    children: ReactNode
}

const DURATION = 260

// Full-screen panel that slides in from the right over the current screen,
// tab bar included. Used for Ranks so it can live off the bottom bar.
// The panel's own back button calls onClose; Android's back button and the
// Escape key on web do too, through the Modal's onRequestClose.
const SlideOver = ({ visible, onClose, children }: Props) => {
    const { width } = useWindowDimensions()
    // 0 = off screen to the right, 1 = fully open.
    const progress = useRef(new Animated.Value(0)).current
    // Stays true through the closing animation so the panel can slide out
    // before the Modal unmounts it.
    const [mounted, setMounted] = useState(false)

    // Opening mounts the Modal first; closing slides out, then unmounts.
    useEffect(() => {
        if (visible) {
            setMounted(true)
            return
        }
        Animated.timing(progress, {
            toValue: 0,
            duration: DURATION,
            easing: Easing.in(Easing.cubic),
            useNativeDriver: Platform.OS !== 'web',
        }).start(({ finished }) => {
            // Not finished means it was reopened mid-slide, so stay mounted.
            if (finished) setMounted(false)
        })
    }, [visible, progress])

    // Slide in once the Modal is on screen.
    useEffect(() => {
        if (!mounted || !visible) return
        Animated.timing(progress, {
            toValue: 1,
            duration: DURATION,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: Platform.OS !== 'web',
        }).start()
    }, [mounted, visible, progress])

    const translateX = progress.interpolate({ inputRange: [0, 1], outputRange: [width, 0] })

    return (
        <Modal
            visible={mounted}
            transparent
            animationType="none"
            statusBarTranslucent
            onRequestClose={onClose}
        >
            {/* Dims the screen underneath while the panel slides. */}
            <Animated.View style={[styles.backdrop, { opacity: progress }]} />
            <Animated.View style={[styles.panel, { transform: [{ translateX }] }]}>
                {children}
            </Animated.View>
        </Modal>
    )
}

export default SlideOver

// Spelled out because StyleSheet.absoluteFillObject was removed in newer
// React Native versions.
const fill = { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 } as const

const styles = StyleSheet.create({
    backdrop: { ...fill, backgroundColor: 'rgba(0,0,0,0.35)' },
    panel: { ...fill, backgroundColor: colors.background },
})