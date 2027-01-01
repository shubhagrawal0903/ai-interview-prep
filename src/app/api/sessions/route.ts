import { NextResponse } from 'next/server';
import { auth } from '@clerk/nextjs/server';
import { getPastSessions } from '@/lib/db/sessionFetcher';
import { saveSession } from '@/lib/db/sessionSaver';

const UUID_PATTERN = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

export async function GET() {
  try {
    const { userId } = await auth();
    if (!userId) {
      return NextResponse.json(
        { error: 'Unauthorized. Please sign in to view your sessions.' },
        { status: 401 }
      );
    }

    return NextResponse.json({ sessions: await getPastSessions(userId) });
  } catch (error) {
    console.error('Error in fetch sessions API:', error);
    return NextResponse.json(
      { error: 'Failed to load sessions. Please try again.' },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const { userId } = await auth();
    if (!userId) {
      return NextResponse.json(
        { error: 'Unauthorized. Please sign in to save your session.' },
        { status: 401 }
      );
    }

    const { sessionId, topic, sessionData } = await request.json();

    if (
      typeof sessionId !== 'string' ||
      !UUID_PATTERN.test(sessionId) ||
      typeof topic !== 'string' ||
      !topic ||
      !Array.isArray(sessionData)
    ) {
      return NextResponse.json(
        { error: 'Missing or invalid fields: sessionId, topic and sessionData' },
        { status: 400 }
      );
    }

    await saveSession({ sessionId, topic, sessionData, userId });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error in save session API:', error);
    return NextResponse.json(
      { error: 'Failed to save session. Please try again.' },
      { status: 500 }
    );
  }
}
