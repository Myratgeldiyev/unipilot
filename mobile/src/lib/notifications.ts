import 'expo-sqlite/localStorage/install';

import * as Notifications from 'expo-notifications';
import { useEffect } from 'react';

import { upcomingCheckInReminders } from './attendance';
import { coachReminders, type CoachSettings } from './coach';
import { recordAttendance, useAssessments, useProfile, useSchedule } from './data';
import type { Assessment } from './grades';
import type { Tables } from './database.types';

const CHECK_IN_CATEGORY = 'class_check_in';
const ACTION_ATTENDED = 'attended';
const ACTION_ABSENT = 'absent';
const ENABLED_KEY = 'unipilot.checkInNotifications';
const COACH_KEY = 'unipilot.coachNotifications';

/** iOS keeps at most 64 pending local notifications per app: 40 check-ins + 20 coach reminders. */
const MAX_SCHEDULED = 40;
const MAX_COACH = 20;
const SCHEDULE_DAYS = 14;
const COACH_DAYS = 7;

type CheckInData = {
  kind: 'check_in';
  courseId: string;
  sessionId: string;
  date: string;
};

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldPlaySound: false,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

let categoryReady: Promise<unknown> | null = null;

function ensureCategory() {
  categoryReady ??= Notifications.setNotificationCategoryAsync(CHECK_IN_CATEGORY, [
    { identifier: ACTION_ATTENDED, buttonTitle: 'I attended', options: { opensAppToForeground: false } },
    { identifier: ACTION_ABSENT, buttonTitle: 'I missed it', options: { opensAppToForeground: false, isDestructive: true } },
  ]);
  return categoryReady;
}

export function checkInNotificationsEnabled(): boolean {
  return globalThis.localStorage.getItem(ENABLED_KEY) === 'on';
}

/** Ask for permission when turning reminders on. Returns whether they are now enabled. */
export async function setCheckInNotificationsEnabled(enabled: boolean): Promise<boolean> {
  if (enabled) {
    const current = await Notifications.getPermissionsAsync();
    const granted = current.granted || (await Notifications.requestPermissionsAsync()).granted;
    if (!granted) return false;
  }
  globalThis.localStorage.setItem(ENABLED_KEY, enabled ? 'on' : 'off');
  if (!enabled) await cancelCheckIns();
  return enabled;
}

async function cancelKind(kind: 'check_in' | 'coach') {
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  await Promise.all(
    scheduled
      .filter((request) => (request.content.data as { kind?: string } | undefined)?.kind === kind)
      .map((request) => Notifications.cancelScheduledNotificationAsync(request.identifier)),
  );
}

const cancelCheckIns = () => cancelKind('check_in');

export function coachNotificationsEnabled(): boolean {
  return globalThis.localStorage.getItem(COACH_KEY) === 'on';
}

/** Morning summaries and exam/deadline alerts. Asks for permission when turned on. */
export async function setCoachNotificationsEnabled(enabled: boolean): Promise<boolean> {
  if (enabled) {
    const current = await Notifications.getPermissionsAsync();
    const granted = current.granted || (await Notifications.requestPermissionsAsync()).granted;
    if (!granted) return false;
  }
  globalThis.localStorage.setItem(COACH_KEY, enabled ? 'on' : 'off');
  if (!enabled) await cancelKind('coach');
  return enabled;
}

/** Replace the coach's morning summaries and alerts for the coming week. */
export async function rescheduleCoach(schedule: ScheduleData, assessments: Assessment[], settings: CoachSettings) {
  await cancelKind('coach');
  if (!coachNotificationsEnabled()) return;

  const reminders = coachReminders(new Date(), schedule, assessments, settings, COACH_DAYS).slice(0, MAX_COACH);
  for (const reminder of reminders) {
    await Notifications.scheduleNotificationAsync({
      content: { title: reminder.title, body: reminder.body, data: { kind: 'coach', id: reminder.id } },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: reminder.fireAt },
    });
  }
}

type ScheduleData = Parameters<typeof upcomingCheckInReminders>[1];

/** Replace all check-in reminders with ones for the next two weeks of classes. */
export async function rescheduleCheckIns(schedule: ScheduleData) {
  await cancelCheckIns();
  if (!checkInNotificationsEnabled()) return;
  await ensureCategory();

  const reminders = upcomingCheckInReminders(new Date(), schedule, SCHEDULE_DAYS).slice(0, MAX_SCHEDULED);
  for (const { occurrence, fireAt } of reminders) {
    const data: CheckInData = {
      kind: 'check_in',
      courseId: occurrence.course.id,
      sessionId: occurrence.session.id,
      date: occurrence.date,
    };
    await Notifications.scheduleNotificationAsync({
      content: {
        title: occurrence.course.name,
        body: 'Class just ended. Did you attend?',
        categoryIdentifier: CHECK_IN_CATEGORY,
        data,
      },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: fireAt },
    });
  }
}

async function handleResponse(response: Notifications.NotificationResponse) {
  const data = response.notification.request.content.data as Partial<CheckInData> | undefined;
  if (data?.kind !== 'check_in' || !data.courseId || !data.sessionId || !data.date) return;

  const status: Tables<'attendance_records'>['status'] | null =
    response.actionIdentifier === ACTION_ATTENDED
      ? 'attended'
      : response.actionIdentifier === ACTION_ABSENT
        ? 'absent'
        : null;
  // A plain tap just opens the app, where Today lists the unanswered class.
  if (!status) return;

  await recordAttendance({ course_id: data.courseId, session_id: data.sessionId, occurred_on: data.date, status });
}

/** Keeps check-ins and coach reminders in sync with the data, and records answers from notification buttons. */
export function useReminderSync() {
  const schedule = useSchedule();
  const { semester, periods, courses, sessions, isLoading } = schedule;
  const { data: assessments = [] } = useAssessments();
  const { data: profile } = useProfile();

  // Reschedule whenever the schedule, deadlines or coach settings change.
  const signature = JSON.stringify([
    semester,
    periods,
    courses.map((c) => [c.id, c.name]),
    sessions,
    assessments.map((a) => [a.id, a.due_at, a.submitted, a.score]),
    profile && [profile.morning_summary_lead_minutes, profile.morning_summary_fallback_time, profile.quiet_hours_start, profile.quiet_hours_end],
  ]);
  useEffect(() => {
    if (isLoading) return;
    const data = { semester, periods, courses, sessions };
    const courseIds = new Set(courses.map((course) => course.id));
    const settings: CoachSettings = {
      leadMinutes: profile?.morning_summary_lead_minutes ?? 60,
      fallbackTime: profile?.morning_summary_fallback_time ?? '09:00:00',
      quietStart: profile?.quiet_hours_start ?? null,
      quietEnd: profile?.quiet_hours_end ?? null,
    };
    // Reminders are best-effort; Today still shows everything that matters.
    rescheduleCheckIns(data).catch(() => {});
    rescheduleCoach(data, assessments.filter((a) => courseIds.has(a.course_id)), settings).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signature, isLoading]);

  useEffect(() => {
    const last = Notifications.getLastNotificationResponse();
    if (last) {
      handleResponse(last).finally(() => Notifications.clearLastNotificationResponse());
    }
    const subscription = Notifications.addNotificationResponseReceivedListener((response) => {
      handleResponse(response).catch(() => {});
    });
    return () => subscription.remove();
  }, []);
}
