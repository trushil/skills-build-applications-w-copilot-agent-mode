import { Activity, Team, User, Workout } from '../models/index.js';
import mongoose from 'mongoose';

function httpError(status: number, message: string) {
  return Object.assign(new Error(message), { status });
}

function isObjectId(value: unknown): value is string {
  return typeof value === 'string' && mongoose.isValidObjectId(value);
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' ? value as Record<string, unknown> : {};
}

export async function listActivities() {
  return Activity.find().lean();
}

export async function createActivity(_input: unknown) {
  const input = asRecord(_input);
  const userId = input.userId;
  const teamId = input.teamId;
  const type = typeof input.type === 'string' ? input.type.trim() : '';
  const minutes = typeof input.minutes === 'number' ? input.minutes : Number(input.minutes);

  if (!isObjectId(userId) || !isObjectId(teamId) || !type || !Number.isFinite(minutes) || minutes <= 0) {
    throw httpError(400, 'A valid userId, teamId, type, and positive minutes are required');
  }

  const [user, team] = await Promise.all([
    User.findById(userId).lean(),
    Team.findById(teamId).lean(),
  ]);
  if (!user) throw httpError(404, 'User not found');
  if (!team) throw httpError(404, 'Team not found');

  const activity = await Activity.create({
    user: userId,
    team: teamId,
    type,
    minutes,
    points: minutes,
    occurredAt: new Date(),
  });
  return activity.toObject();
}

export async function listTeams() {
  return Team.find().lean();
}

export async function createTeam(_input: unknown) {
  const input = asRecord(_input);
  const name = typeof input.name === 'string' ? input.name.trim() : '';
  const mascot = typeof input.mascot === 'string' ? input.mascot.trim() : '';
  if (!name) throw httpError(400, 'Team name is required');

  const memberIds = Array.isArray(input.members)
    ? input.members.filter((member): member is string => typeof member === 'string' && isObjectId(member))
    : [];
  if (Array.isArray(input.members) && input.members.some((member) => typeof member !== 'string' || !isObjectId(member))) {
    throw httpError(400, 'Team members must be valid user IDs');
  }
  if (memberIds.length > 0) {
    const count = await User.countDocuments({ _id: { $in: memberIds } });
    if (count !== memberIds.length) throw httpError(404, 'One or more team members were not found');
  }

  const team = await Team.create({ name, mascot: mascot || 'Unknown', members: memberIds });
  return team.toObject();
}

export async function getLeaderboard() {
  const totals = await Activity.aggregate([
    { $group: { _id: '$team', totalPoints: { $sum: '$points' } } },
  ]);
  const teamIds = totals.map((entry) => entry._id).filter((id) => id);
  const teams = await Team.find({ _id: { $in: teamIds } }).lean();
  const teamById = new Map(teams.map((team) => [team._id.toString(), team]));

  return totals
    .map((entry) => ({
      teamName: teamById.get(entry._id.toString())?.name,
      totalPoints: entry.totalPoints,
    }))
    .filter((entry): entry is { teamName: string; totalPoints: number } => Boolean(entry.teamName))
    .sort((a, b) => b.totalPoints - a.totalPoints || a.teamName.localeCompare(b.teamName))
    .map((entry, index) => ({ ...entry, rank: index + 1 }));
}

export async function suggestWorkouts(_userEmail: string) {
  const userEmail = _userEmail.trim().toLowerCase();
  const user = await User.findOne({ email: userEmail }).lean();
  if (!user) throw httpError(404, 'User not found');

  const recentActivities = await Activity.find({ user: user._id })
    .sort({ occurredAt: -1 })
    .limit(5)
    .lean();
  const focus = recentActivities[0]?.type
    ? (typeof recentActivities[0].type === 'string'
      && ['run', 'walk', 'cycle', 'swim'].includes(recentActivities[0].type)
      ? 'endurance'
      : recentActivities[0].type)
    : (typeof user.fitnessGoal === 'string' ? user.fitnessGoal : 'mobility');

  let workout = await Workout.findOne({
    focus: { $regex: `^${focus.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, $options: 'i' },
  }).lean();
  if (!workout) workout = await Workout.findOne({ focus: { $regex: /^endurance|strength|mobility/i } }).lean();
  if (!workout) return [];

  const reasonActivity = recentActivities[0]?.type
    ? `Based on your recent ${recentActivities[0].type} activity`
    : `Based on your ${focus} fitness goal`;
  return [{ ...workout, reason: `${reasonActivity}; this workout targets ${workout.focus}.` }];
}

export { User };
