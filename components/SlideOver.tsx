import { ReactNode, useEffect, useRef, useState } from 'react'
import {
    Animated,
    Easing,
    Modal,
    Platform,
    Pressable,
    StyleSheet,
    View,
    useWindowDimensions,
} from 'react-native'
import { colors, shadow } from '../theme/colors'

type Props = {
    visible: boolean
    onClose: () => void
    // Panel width in pixels. Left out, the panel fills the screen, which is how
    // Ranks uses it. A narrower panel leaves the page visible behind the dim.
    width?: number
    children: ReactNode
}

const DURATION = 260

// On web the app renders inside a phone-sized frame, but a Modal escapes that
// frame and anchors to the browser window, which parks the panel on the far
// right of the monitor. Keep the panel inside a column of the same width.
// Must match the device frame's maxWidth in app/_layout.tsx.
const WEB_FRAME_WIDTH = 430

// Panel that slides in from the right over the current screen, tab bar
// included. The panel's own close control calls onClose; Android's back button
// and the Escape key on web do too, through the Modal's onRequestClose.
const SlideOver = ({ visible, onClose, width: panelWidth, children }: Props) => {
    const { width: screenWidth } = useWindowDimensions()
    // Slide the panel's own width, so a narrow drawer starts just off screen
    // rather than a full screen away.
    const slideFrom = panelWidth ?? screenWidth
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

    const translateX = progress.interpolate({ inputRange: [0, 1], outputRange: [slideFrom, 0] })

    // A partial-width panel anchors to the right edge of the column. A
    // full-width one covers everything, so the shared absolute fill is enough.
    const panel = panelWidth
        ? {
            position: 'absolute' as const,
            top: 0,
            right: 0,
            bottom: 0,
            width: panelWidth,
            backgroundColor: colors.background,
            ...shadow.raised,
        }
        : styles.panel

    return (
        <Modal
            visible={mounted}
            transparent
            animationType="none"
            statusBarTranslucent
            onRequestClose={onClose}
        >
            {/* Dims everything and closes on tap. Only reachable when the panel
                does not cover the whole screen. */}
            <Pressable style={fill} onPress={onClose} accessibilityLabel="Close" />
            <Animated.View style={[styles.backdrop, { opacity: progress }]} pointerEvents="none" />

            <View style={styles.frame} pointerEvents="box-none">
                <View style={styles.frameInner} pointerEvents="box-none">
                    <Animated.View style={[panel, { transform: [{ translateX }] }]}>
                        {children}
                    </Animated.View>
                </View>
            </View>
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
    frame: { ...fill, alignItems: 'center' },
    frameInner: {
        flex: 1,
        width: '100%',
        // Native has no simulated frame, so the column is the whole screen.
        maxWidth: Platform.OS === 'web' ? WEB_FRAME_WIDTH : undefined,
    },
})