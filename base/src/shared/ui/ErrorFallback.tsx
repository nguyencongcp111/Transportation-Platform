import { Button, Stack, Text, Title } from '@mantine/core'

type ErrorFallbackProps = {
  title?: string
  message: string
  onRetry?: () => void
}

export function ErrorFallback({
  title = 'Đã có lỗi xảy ra',
  message,
  onRetry,
}: ErrorFallbackProps) {
  return (
    <Stack align="center" gap="sm" py="xl" ta="center">
      <Title order={2} size="h3">
        {title}
      </Title>
      <Text c="dimmed">{message}</Text>
      {onRetry && (
        <Button variant="light" onClick={onRetry}>
          Thử lại
        </Button>
      )}
    </Stack>
  )
}
