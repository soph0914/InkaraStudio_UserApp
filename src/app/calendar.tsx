// File summary: calendar.tsx - Monthly calendar where users plan occasions. Tap a date to add an event with a name and note.
import { Ionicons } from "@expo/vector-icons";
import * as SecureStore from "expo-secure-store";
import { useFocusEffect, useRouter } from "expo-router";
import * as Notifications from "expo-notifications";
import { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import BottomTabBar from "./BottomTabBar";
import { API_URL } from "../config/apiConfig";
import { FASHION_THEME } from "../constants/fashionTheme";

// One saved event as the backend returns it
type CalendarEvent = {
  event_id: number;
  event_date: string; // YYYY-MM-DD
  event_name: string;
  note: string | null;
};

const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];
const SHORT_MONTHS = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

// Adds a leading zero so 5 becomes "05"
const pad = (value: number) => String(value).padStart(2, "0");

// Builds YYYY-MM-DD from a year, a zero-based month and a day
const toDateString = (year: number, monthIndex: number, day: number) =>
  `${year}-${pad(monthIndex + 1)}-${pad(day)}`;

// Turns "2026-09-05" into "5 Sep 2026"
const formatShortDate = (dateString: string) => {
  const [year, month, day] = dateString.split("-").map(Number);
  return `${day} ${SHORT_MONTHS[month - 1]} ${year}`;
};

// Asks for notification permission the first time it is needed
const ensureNotificationPermission = async () => {
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  const asked = await Notifications.requestPermissionsAsync();
  return asked.granted;
};

// Schedules two reminders: the day before at 9:00 and the event day at 8:00
const scheduleEventReminders = async (event: CalendarEvent) => {
  const [year, month, day] = event.event_date.split("-").map(Number);
  const slots = [
    { when: new Date(year, month - 1, day - 1, 9, 0), label: "Tomorrow" },
    { when: new Date(year, month - 1, day, 8, 0), label: "Today" },
  ];
  for (const slot of slots) {
    if (slot.when.getTime() <= Date.now()) continue;
    await Notifications.scheduleNotificationAsync({
      content: {
        title: `${slot.label}: ${event.event_name}`,
        body: event.note || "Check the outfit you planned for this occasion.",
        data: { eventId: event.event_id },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: slot.when,
      },
    });
  }
};

// Removes the scheduled reminders of one deleted event
const cancelEventReminders = async (eventId: number) => {
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  await Promise.all(
    scheduled
      .filter((item) => item.content.data?.eventId === eventId)
      .map((item) => Notifications.cancelScheduledNotificationAsync(item.identifier))
  );
};

// Reads the login token saved at sign-in
const getAuthToken = async () => {
  try {
    return await SecureStore.getItemAsync("authToken");
  } catch {
    return null;
  }
};

export default function CalendarScreen() {
  const router = useRouter();

  // Today uses the phone's local date, so the highlighted day is correct for the user
  const today = new Date();
  const todayString = toDateString(today.getFullYear(), today.getMonth(), today.getDate());

  const [viewYear, setViewYear] = useState(today.getFullYear());
  const [viewMonth, setViewMonth] = useState(today.getMonth()); // 0 = January
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [loading, setLoading] = useState(false);
  const [errorText, setErrorText] = useState<string | null>(null);

  // The date whose popup is open (null = popup closed)
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [eventName, setEventName] = useState("");
  const [eventNote, setEventNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const monthKey = `${viewYear}-${pad(viewMonth + 1)}`;

  // Loads all events of the month being shown
  const loadEvents = useCallback(async () => {
    setLoading(true);
    setErrorText(null);
    try {
      const token = await getAuthToken();
      if (!token) {
        setErrorText("Please log in to see your calendar.");
        setEvents([]);
        return;
      }
      const response = await fetch(`${API_URL}/api/calendar?month=${monthKey}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await response.json();
      if (!response.ok) {
        setErrorText(data?.error || "Could not load events.");
        setEvents([]);
        return;
      }
      setEvents(Array.isArray(data) ? data : []);
    } catch (error) {
      console.error("Calendar load error:", error);
      setErrorText("Could not reach the server.");
    } finally {
      setLoading(false);
    }
  }, [monthKey]);

  // Reload every time the screen is opened or the month changes
  useFocusEffect(
    useCallback(() => {
      void loadEvents();
    }, [loadEvents])
  );

  // Groups events by date so each day cell can show a dot
  const eventsByDate: Record<string, CalendarEvent[]> = {};
  events.forEach((event) => {
    if (!eventsByDate[event.event_date]) {
      eventsByDate[event.event_date] = [];
    }
    eventsByDate[event.event_date].push(event);
  });

  const selectedEvents = selectedDate ? eventsByDate[selectedDate] || [] : [];

  // Moves to the previous or next month
  const goToMonth = (step: number) => {
    const next = new Date(viewYear, viewMonth + step, 1);
    setViewYear(next.getFullYear());
    setViewMonth(next.getMonth());
  };

  // Opens the popup for one date and clears the form
  const openDay = (dateString: string) => {
    setSelectedDate(dateString);
    setEventName("");
    setEventNote("");
    setFormError(null);
  };

  // Saves a new event for the selected date
  const saveEvent = async () => {
    if (!selectedDate) return;
    const name = eventName.trim();
    if (!name) {
      setFormError("Please enter an event name.");
      return;
    }
    setSaving(true);
    setFormError(null);
    try {
      const token = await getAuthToken();
      if (!token) {
        setFormError("Please log in first.");
        return;
      }
      const response = await fetch(`${API_URL}/api/calendar`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          event_date: selectedDate,
          event_name: name,
          note: eventNote.trim(),
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        setFormError(data?.error || "Could not save the event.");
        return;
      }
      // Remind the user about this event if permission is allowed
      try {
        if (await ensureNotificationPermission()) {
          await scheduleEventReminders(data as CalendarEvent);
        }
      } catch (reminderError) {
        console.error("Reminder scheduling error:", reminderError);
      }
      setEventName("");
      setEventNote("");
      await loadEvents();
    } catch (error) {
      console.error("Calendar save error:", error);
      setFormError("Could not reach the server.");
    } finally {
      setSaving(false);
    }
  };

  // Deletes one event after the user taps the bin icon
  const deleteEvent = async (eventId: number) => {
    setFormError(null);
    try {
      const token = await getAuthToken();
      if (!token) {
        setFormError("Please log in first.");
        return;
      }
      const response = await fetch(`${API_URL}/api/calendar/${eventId}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok) {
        const data = await response.json().catch(() => null);
        setFormError(data?.error || "Could not delete the event.");
        return;
      }
      try {
        await cancelEventReminders(eventId);
      } catch (reminderError) {
        console.error("Reminder cancel error:", reminderError);
      }
      await loadEvents();
    } catch (error) {
      console.error("Calendar delete error:", error);
      setFormError("Could not reach the server.");
    }
  };

  // Build the grid: blank cells before day 1, then every day of the month
  const firstWeekday = new Date(viewYear, viewMonth, 1).getDay();
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
  const cells: (number | null)[] = [
    ...Array(firstWeekday).fill(null),
    ...Array.from({ length: daysInMonth }, (_, index) => index + 1),
  ];
  while (cells.length % 7 !== 0) {
    cells.push(null);
  }

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton} activeOpacity={0.85}>
          <Ionicons name="chevron-back" size={22} color={FASHION_THEME.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Calendar</Text>
        <View style={styles.backButton} />
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* MONTH SWITCHER */}
        <View style={styles.monthRow}>
          <TouchableOpacity onPress={() => goToMonth(-1)} style={styles.monthButton} activeOpacity={0.85}>
            <Ionicons name="chevron-back" size={20} color={FASHION_THEME.primary} />
          </TouchableOpacity>
          <Text style={styles.monthTitle}>
            {MONTH_NAMES[viewMonth]} {viewYear}
          </Text>
          <TouchableOpacity onPress={() => goToMonth(1)} style={styles.monthButton} activeOpacity={0.85}>
            <Ionicons name="chevron-forward" size={20} color={FASHION_THEME.primary} />
          </TouchableOpacity>
        </View>

        {/* WEEKDAY NAMES */}
        <View style={styles.weekRow}>
          {WEEKDAYS.map((weekday) => (
            <Text key={weekday} style={styles.weekText}>
              {weekday}
            </Text>
          ))}
        </View>

        {/* DAY GRID */}
        <View style={styles.grid}>
          {cells.map((day, index) => {
            if (day === null) {
              return <View key={`blank-${index}`} style={styles.cell} />;
            }
            const dateString = toDateString(viewYear, viewMonth, day);
            const dayHasEvents = (eventsByDate[dateString] || []).length > 0;
            const isToday = dateString === todayString;
            return (
              <TouchableOpacity
                key={dateString}
                style={[styles.cell, isToday && styles.cellToday]}
                onPress={() => openDay(dateString)}
                activeOpacity={0.8}
              >
                <Text style={[styles.dayText, isToday && styles.dayTextToday]}>{day}</Text>
                {dayHasEvents ? <View style={styles.eventDot} /> : null}
              </TouchableOpacity>
            );
          })}
        </View>

        {loading ? <ActivityIndicator style={styles.loader} color={FASHION_THEME.primary} /> : null}
        {errorText ? <Text style={styles.errorText}>{errorText}</Text> : null}

      </ScrollView>

      {/* DAY POPUP: event name, note, save (and the day's events with delete) */}
      <Modal
        visible={selectedDate !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setSelectedDate(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>
              {selectedDate ? formatShortDate(selectedDate) : ""}
            </Text>

            {selectedEvents.length > 0 ? (
              <View style={styles.dayEventList}>
                {selectedEvents.map((event) => (
                  <View key={event.event_id} style={styles.dayEventRow}>
                    <View style={styles.dayEventTextBlock}>
                      <Text style={styles.dayEventName}>{event.event_name}</Text>
                      {event.note ? <Text style={styles.dayEventNote}>{event.note}</Text> : null}
                    </View>
                    <TouchableOpacity onPress={() => void deleteEvent(event.event_id)} hitSlop={8}>
                      <Ionicons name="trash-outline" size={18} color={FASHION_THEME.muted} />
                    </TouchableOpacity>
                  </View>
                ))}
              </View>
            ) : null}

            <Text style={styles.fieldLabel}>Event</Text>
            <TextInput
              value={eventName}
              onChangeText={setEventName}
              placeholder="e.g. Birthday party"
              placeholderTextColor={FASHION_THEME.softText}
              maxLength={80}
              style={styles.input}
            />

            <Text style={styles.fieldLabel}>Note</Text>
            <TextInput
              value={eventNote}
              onChangeText={setEventNote}
              placeholder="Optional"
              placeholderTextColor={FASHION_THEME.softText}
              maxLength={500}
              multiline
              style={[styles.input, styles.noteInput]}
            />

            {formError ? <Text style={styles.errorText}>{formError}</Text> : null}

            <View style={styles.modalButtons}>
              <TouchableOpacity onPress={() => setSelectedDate(null)} style={styles.secondaryButton} activeOpacity={0.85}>
                <Text style={styles.secondaryButtonText}>Close</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => void saveEvent()}
                disabled={saving}
                style={[styles.primaryButton, saving && styles.buttonDisabled]}
                activeOpacity={0.85}
              >
                {saving ? (
                  <ActivityIndicator color={FASHION_THEME.onPrimary} />
                ) : (
                  <Text style={styles.primaryButtonText}>Save</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      <BottomTabBar active="home" />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: FASHION_THEME.background },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  backButton: { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
  headerTitle: { fontSize: 18, fontWeight: "700", color: FASHION_THEME.text },
  scrollContent: { paddingHorizontal: 20, paddingBottom: 24 },

  monthRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 8 },
  monthButton: {
    width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center",
    backgroundColor: FASHION_THEME.surface, borderWidth: 1, borderColor: FASHION_THEME.border,
  },
  monthTitle: { fontSize: 18, fontWeight: "700", color: FASHION_THEME.text },

  weekRow: { flexDirection: "row", marginTop: 16 },
  weekText: { flex: 1, textAlign: "center", fontSize: 12, fontWeight: "600", color: FASHION_THEME.softText },

  grid: { flexDirection: "row", flexWrap: "wrap", marginTop: 6 },
  cell: { width: "14.28%", height: 48, alignItems: "center", justifyContent: "center", borderRadius: 12 },
  cellToday: { backgroundColor: FASHION_THEME.accentSoft },
  dayText: { fontSize: 15, color: FASHION_THEME.text },
  dayTextToday: { fontWeight: "700", color: FASHION_THEME.accentDark },
  eventDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: FASHION_THEME.accent, marginTop: 3 },

  loader: { marginTop: 12 },
  errorText: { marginTop: 10, fontSize: 13, color: FASHION_THEME.danger },


  modalBackdrop: {
    flex: 1, backgroundColor: FASHION_THEME.overlay, alignItems: "center", justifyContent: "center", padding: 24,
  },
  modalCard: {
    width: "100%", padding: 20, borderRadius: 20, backgroundColor: FASHION_THEME.surface,
    borderWidth: 1, borderColor: FASHION_THEME.border,
  },
  modalTitle: { fontSize: 18, fontWeight: "700", color: FASHION_THEME.text, marginBottom: 12 },
  dayEventList: { marginBottom: 12, gap: 8 },
  dayEventRow: {
    flexDirection: "row", alignItems: "center", justifyContent: "space-between", padding: 10, borderRadius: 12,
    backgroundColor: FASHION_THEME.accentSoft,
  },
  dayEventTextBlock: { flex: 1, paddingRight: 8 },
  dayEventName: { fontSize: 14, fontWeight: "700", color: FASHION_THEME.text },
  dayEventNote: { fontSize: 12, color: FASHION_THEME.softText, marginTop: 2 },
  fieldLabel: { fontSize: 13, fontWeight: "600", color: FASHION_THEME.muted, marginTop: 10, marginBottom: 6 },
  input: {
    borderWidth: 1, borderColor: FASHION_THEME.border, borderRadius: 12, paddingHorizontal: 12,
    paddingVertical: 10, fontSize: 15, color: FASHION_THEME.text, backgroundColor: FASHION_THEME.background,
  },
  noteInput: { minHeight: 70, textAlignVertical: "top" },
  modalButtons: { flexDirection: "row", gap: 10, marginTop: 16 },
  secondaryButton: {
    flex: 1, paddingVertical: 12, borderRadius: 12, alignItems: "center", borderWidth: 1, borderColor: FASHION_THEME.border,
  },
  secondaryButtonText: { fontSize: 15, fontWeight: "600", color: FASHION_THEME.muted },
  primaryButton: {
    flex: 1, paddingVertical: 12, borderRadius: 12, alignItems: "center", backgroundColor: FASHION_THEME.primary,
  },
  primaryButtonText: { fontSize: 15, fontWeight: "700", color: FASHION_THEME.onPrimary },
  buttonDisabled: { opacity: 0.6 },
});
