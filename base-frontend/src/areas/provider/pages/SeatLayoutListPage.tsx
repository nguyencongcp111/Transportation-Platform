import {
  Alert,
  Anchor,
  Button,
  Card,
  Group,
  NativeSelect,
  Stack,
  Table,
  Text,
  TextInput,
  Title,
} from '@mantine/core'
import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { catalogErrorMessage } from '@/areas/provider/catalog/catalogErrors'
import {
  useFleetActions,
  useSeatClasses,
  useSeatLayoutTemplates,
  useSeatLayouts,
} from '@/areas/provider/fleet/api'
import type { TemplateCode } from '@/areas/provider/fleet/types'
import { EmptyState, ErrorFallback, PageHeader } from '@/shared/ui'

/** Task 17: seat layouts, created from a built-in template (plan C10). */
export function SeatLayoutListPage() {
  const layouts = useSeatLayouts()
  return (
    <Stack>
      <PageHeader title="Sơ đồ ghế" />
      {layouts.isError ? (
        <ErrorFallback
          message={catalogErrorMessage(layouts.error)}
          onRetry={() => void layouts.refetch()}
        />
      ) : (layouts.data ?? []).length === 0 && !layouts.isPending ? (
        <EmptyState
          title="Chưa có sơ đồ"
          description="Tạo sơ đồ đầu tiên từ một mẫu có sẵn bên dưới."
        />
      ) : (
        <Table striped>
          <Table.Thead>
            <Table.Tr>
              <Table.Th>Tên sơ đồ</Table.Th>
              <Table.Th>Số ghế</Table.Th>
              <Table.Th>Hạng ghế</Table.Th>
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {(layouts.data ?? []).map((l) => (
              <Table.Tr key={l.layoutId}>
                <Table.Td>
                  <Anchor component={Link} to={`/provider/seat-layouts/${l.layoutId}`}>
                    {l.name}
                  </Anchor>
                </Table.Td>
                <Table.Td>{l.seatCount}</Table.Td>
                <Table.Td>{l.seatClassNames.join(', ')}</Table.Td>
              </Table.Tr>
            ))}
          </Table.Tbody>
        </Table>
      )}
      <CreateFromTemplate />
    </Stack>
  )
}

function CreateFromTemplate() {
  const navigate = useNavigate()
  const templates = useSeatLayoutTemplates()
  const seatClasses = useSeatClasses()
  const { createSeatLayout } = useFleetActions()
  const [template, setTemplate] = useState<TemplateCode | ''>('')
  const [name, setName] = useState('')
  const [defaultClass, setDefaultClass] = useState('')
  const [deckTwoClass, setDeckTwoClass] = useState('')
  const [failure, setFailure] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const chosen = templates.data?.find((t) => t.code === template)
  const classOptions = (seatClasses.data ?? []).map((c) => ({
    value: c.seatClassId,
    label: c.name,
  }))

  async function submit(event: FormEvent) {
    event.preventDefault()
    setFailure(null)
    if (!template || !name.trim() || !defaultClass) {
      setFailure('Chọn mẫu, nhập tên và chọn hạng ghế mặc định.')
      return
    }
    setSaving(true)
    try {
      const created = await createSeatLayout({
        name: name.trim(),
        templateCode: template,
        defaultSeatClassId: defaultClass,
        ...(chosen && chosen.decks > 1 && deckTwoClass
          ? { deckSeatClassIds: { '2': deckTwoClass } }
          : {}),
      })
      navigate(`/provider/seat-layouts/${created.layoutId}`)
    } catch (e) {
      setFailure(catalogErrorMessage(e))
    } finally {
      setSaving(false)
    }
  }

  return (
    <Card withBorder>
      <form onSubmit={submit} noValidate>
        <Stack gap="xs">
          <Title order={2} size="h4">
            Tạo từ mẫu
          </Title>
          {classOptions.length === 0 && (
            <Text size="sm" c="dimmed">
              Cần tạo hạng ghế trước ở trang “Hạng ghế & loại xe”.
            </Text>
          )}
          {failure && <Alert color="red">{failure}</Alert>}
          <Group grow align="flex-start">
            <NativeSelect
              label="Mẫu sơ đồ"
              value={template}
              onChange={(e) => setTemplate(e.currentTarget.value as TemplateCode | '')}
              data={[
                { value: '', label: 'Chọn mẫu' },
                ...(templates.data ?? []).map((t) => ({
                  value: t.code,
                  label: `${t.name} (${t.seatCount} chỗ)`,
                })),
              ]}
            />
            <TextInput
              label="Tên sơ đồ"
              value={name}
              onChange={(e) => setName(e.currentTarget.value)}
            />
          </Group>
          <Group grow align="flex-start">
            <NativeSelect
              label="Hạng ghế mặc định"
              value={defaultClass}
              onChange={(e) => setDefaultClass(e.currentTarget.value)}
              data={[{ value: '', label: 'Chọn hạng ghế' }, ...classOptions]}
            />
            {chosen && chosen.decks > 1 && (
              <NativeSelect
                label="Hạng ghế tầng 2"
                value={deckTwoClass}
                onChange={(e) => setDeckTwoClass(e.currentTarget.value)}
                data={[{ value: '', label: 'Như mặc định' }, ...classOptions]}
              />
            )}
          </Group>
          <Group justify="flex-end">
            <Button type="submit" loading={saving}>
              Tạo sơ đồ
            </Button>
          </Group>
        </Stack>
      </form>
    </Card>
  )
}
