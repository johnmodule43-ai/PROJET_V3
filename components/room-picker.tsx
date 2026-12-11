'use client'

import { Plus, Users } from 'lucide-react'

type VillageStatusProps = { village: number; seats: number; capacity: number }
type RoomPickerProps = { balance: number; onJoin?: () => void }

export function VillageStatus({ village, seats, capacity }: VillageStatusProps) {
  return (
    <div className="room-chip panel" aria-label={`Village ${village}, ${seats} of ${capacity} players`}>
      <Users size={18} aria-hidden="true" />
      <span aria-hidden="true"><span className="room-name">Village </span><b>#{village}</b> · {seats}/{capacity}</span>
    </div>
  )
}

export default function RoomPicker({ balance, onJoin }: RoomPickerProps) {
  return (
    <div className="wallet-pill panel">
      <span className="wallet-balance">{balance.toFixed(2)} $</span>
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
  )
}
