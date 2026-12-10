'use client'

import { Plus, Users } from 'lucide-react'

type Props = { village: number; seats: number; capacity: number; onJoin?: () => void }

export default function RoomPicker({ village, seats, capacity, onJoin }: Props) {
  return (
    <div className="room-picker">
      <div className="room-chip panel" aria-label={`Village ${village}, ${seats} of ${capacity} players`}>
        <Users size={18} aria-hidden="true" />
        <span aria-hidden="true"><span className="room-name">Village </span><b>#{village}</b> · {seats}/{capacity}</span>
      </div>
      <div className="wallet-pill panel">
        <span className="wallet-balance">0.00 $</span>
        <button
          type="button"
          className="room-add-button"
          aria-label="Join the next village"
          disabled={!onJoin}
          onClick={onJoin}
        >
          <Plus size={20} strokeWidth={3} />
        </button>
      </div>
    </div>
  )
}
