import { useCallback, useState } from 'react'
import { RefreshControl, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useFocusEffect, useRouter } from 'expo-router'
import { Ionicons } from '@expo/vector-icons'
import { useReports } from '../context/ReportsContext'
import { useFavorites } from '../context/FavoritesContext'
import ReportTile from '../components/ReportTile'
import { SkeletonGrid } from '../components/Skeleton'
import NavDrawer from '../components/NavDrawer'
import ScreenHeader, { HeaderButton, useHeaderScroll } from '../components/ScreenHeader'
import { colors, layout, shadow } from '../theme/colors'
import { font } from '../theme/type'

// Everything saved with the heart, in the order it was saved. A root route
// rather than a tab: the bottom bar is full, and this is reached from the
// drawer the way Ranks and Notifications are.
const Favorites = () => {
  const router = useRouter()
  const { reports, refreshReports } = useReports()
  const { favorites, ready } = useFavorites()
  useFocusEffect(useCallback(() => { void refreshReports() }, [refreshReports]))
  const [menuOpen, setMenuOpen] = useState(false)
  const { scrolled, scrollProps } = useHeaderScroll()
  const [refreshing, setRefreshing] = useState(false)

  // Every other scrollable screen pulls to refresh, so this one does too.
  // A gesture that works in four places and not in the fifth reads as broken.
  const onPullRefresh = async () => {
    setRefreshing(true)
    try {
      await refreshReports()
    } finally {
      setRefreshing(false)
    }
  }

  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/home'))

  // Ids, not copies of the reports, so a saved item shows its current status
  // rather than whatever it looked like when it was saved. An id with no
  // report behind it was deleted by its owner, so it drops out quietly.
  const saved = favorites
    .map((id) => reports.find((report) => report.id === id))
    .filter((report): report is NonNullable<typeof report> => !!report)

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScreenHeader
        title="Favorites"
        subtitle={saved.length === 1 ? '1 saved item' : `${saved.length} saved items`}
        scrolled={scrolled}
        onBack={goBack}
        actions={<HeaderButton icon="menu" label="Open menu" onPress={() => setMenuOpen(true)} />}
      />

      <ScrollView
        {...scrollProps}
        contentContainerStyle={styles.scroll}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => void onPullRefresh()}
            tintColor={colors.marker}
            colors={[colors.marker]}
          />
        }
      >
        <View style={styles.column}>
          {!ready ? <SkeletonGrid count={2} /> : saved.length === 0 ? (
            <View style={styles.emptyCard}>
              <Ionicons name="heart-outline" size={30} color={colors.inkSoft} />
              <Text style={styles.emptyTitle}>Nothing saved yet</Text>
              <Text style={styles.emptyText}>
                Tap the heart on any report to keep it here, so you can check back on a
                search without hunting for it in the feed.
              </Text>
              <TouchableOpacity style={styles.emptyButton} onPress={() => router.push('/home')}>
                <Text style={styles.emptyButtonText}>Browse active searches</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <View style={styles.grid}>
              {saved.map((report) => (
                <TouchableOpacity
                  key={report.id}
                  style={styles.gridItem}
                  activeOpacity={0.8}
                  onPress={() => router.push(`/item/${report.id}`)}
                >
                  <ReportTile report={report} />
                </TouchableOpacity>
              ))}
            </View>
          )}
        </View>
      </ScrollView>

      <NavDrawer visible={menuOpen} onClose={() => setMenuOpen(false)} />
    </SafeAreaView>
  )
}

export default Favorites

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.ink },
  scroll: {
    alignItems: 'center',
    paddingTop: 18,
    paddingBottom: 110,
    paddingHorizontal: 16,
    backgroundColor: colors.background,
    flexGrow: 1,
  },
  column: { width: '100%', maxWidth: layout.maxWidth },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' },
  gridItem: { width: '48.5%', marginBottom: 12 },
  emptyCard: {
    ...shadow.card,
    backgroundColor: colors.surface,
    borderRadius: layout.radiusLg,
    paddingVertical: 40,
    paddingHorizontal: 28,
    alignItems: 'center',
  },
  emptyTitle: { ...font.semibold, fontSize: 17, color: colors.ink, marginTop: 14 },
  emptyText: {
    ...font.regular,
    fontSize: 14,
    color: colors.inkMid,
    textAlign: 'center',
    marginTop: 6,
    lineHeight: 20,
  },
  emptyButton: {
    backgroundColor: colors.marker,
    borderRadius: 9,
    paddingVertical: 13,
    paddingHorizontal: 24,
    marginTop: 22,
  },
  emptyButtonText: { ...font.semibold, fontSize: 15, color: colors.surface },
})
