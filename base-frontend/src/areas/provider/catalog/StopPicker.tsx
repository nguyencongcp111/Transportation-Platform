import { Alert, Button, Card, Group, Stack, Text, TextInput } from '@mantine/core'
import { useEffect, useState } from 'react'
import { placeOf } from '@/shared/lib/address'
import { createStop, searchStops } from './api'
import { catalogErrorMessage } from './catalogErrors'
import type { Stop } from './types'

/** Finds a shared stop by name, or adds a new one (plan C3). */
export function StopPicker({
  exclude,
  onPick,
}: {
  exclude: string[]
  onPick: (stop: Stop) => void
}) {
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<Stop[]>([])
  const [creating, setCreating] = useState(false)
  const [newStop, setNewStop] = useState({ name: '', ward: '', province: '' })
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (query.trim().length < 2) return
    let cancelled = false
    searchStops(query.trim())
      .then((found) => {
        if (!cancelled) setResults(found)
      })
      .catch(() => {
        if (!cancelled) setResults([])
      })
    return () => {
      cancelled = true
    }
  }, [query])

  async function create() {
    setError(null)
    const input = {
      name: newStop.name.trim(),
      ward: newStop.ward.trim(),
      province: newStop.province.trim(),
    }
    if (!input.name || !input.ward || !input.province) {
      setError('Nhập tên, phường/xã và tỉnh/thành của điểm dừng.')
      return
    }
    try {
      onPick(await createStop(input))
      setCreating(false)
      setNewStop({ name: '', ward: '', province: '' })
    } catch (e) {
      setError(catalogErrorMessage(e))
    }
  }

  const shown = query.trim().length < 2 ? [] : results.filter((s) => !exclude.includes(s.stopId))
  return (
    <Card withBorder>
      <Stack gap="xs">
        <TextInput
          label="Tìm điểm dừng"
          placeholder="Nhập ít nhất 2 ký tự"
          value={query}
          onChange={(e) => setQuery(e.currentTarget.value)}
        />
        {shown.map((stop) => (
          <Group key={stop.stopId} justify="space-between">
            <Text size="sm">{[stop.name, placeOf(stop)].filter(Boolean).join(' · ')}</Text>
            <Button
              size="xs"
              variant="light"
              aria-label={`Thêm ${stop.name}`}
              onClick={() => onPick(stop)}
            >
              Thêm
            </Button>
          </Group>
        ))}
        {error && <Alert color="red">{error}</Alert>}
        {creating ? (
          <Group align="flex-end">
            <TextInput
              label="Tên điểm dừng mới"
              value={newStop.name}
              onChange={(e) => {
                const name = e.currentTarget.value
                setNewStop((s) => ({ ...s, name }))
              }}
            />
            <TextInput
              label="Phường/Xã"
              placeholder="Ví dụ: P. Hoàng Mai"
              value={newStop.ward}
              onChange={(e) => {
                const ward = e.currentTarget.value
                setNewStop((s) => ({ ...s, ward }))
              }}
            />
            <TextInput
              label="Tỉnh/thành"
              value={newStop.province}
              onChange={(e) => {
                const province = e.currentTarget.value
                setNewStop((s) => ({ ...s, province }))
              }}
            />
            <Button onClick={() => void create()}>Tạo và thêm</Button>
          </Group>
        ) : (
          <Group>
            <Button size="xs" variant="subtle" onClick={() => setCreating(true)}>
              Tạo điểm dừng mới
            </Button>
          </Group>
        )}
      </Stack>
    </Card>
  )
}
