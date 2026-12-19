import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ConfigProvider } from 'antd';
import ruRU from 'antd/locale/ru_RU';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from './App';
import { appTheme } from './theme';

function renderApp() {
  return render(
    <ConfigProvider theme={appTheme} locale={ruRU}>
      <App />
    </ConfigProvider>,
  );
}

function createJsonResponse(body: unknown, status = 200): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  } as Response;
}

describe('Классификатор GitHub Issues', () => {
  const fetchMock = vi.fn<typeof fetch>();

  beforeEach(() => {
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('рендерит пустое состояние, поля формы с подписями и кнопку отправки', () => {
    renderApp();

    expect(screen.getByText('Классификатор GitHub Issues')).toBeInTheDocument();
    expect(screen.getByLabelText(/Заголовок Issue/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Описание Issue/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Классифицировать' })).toBeInTheDocument();
    expect(screen.getByText('Пока нет проверенных обращений')).toBeInTheDocument();
  });

  it('валидирует пустой заголовок, пробелы и слишком короткий текст без вызова fetch', async () => {
    const user = userEvent.setup();
    renderApp();

    const titleInput = screen.getByLabelText(/Заголовок Issue/i);
    const submitButton = screen.getByRole('button', { name: 'Классифицировать' });

    // Пустой заголовок
    await user.click(submitButton);
    expect(await screen.findByText('Введите заголовок Issue')).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();

    // Только пробелы
    await user.type(titleInput, '   ');
    await user.click(submitButton);
    expect(await screen.findByText('Введите заголовок Issue')).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();

    // 2 символа
    await user.clear(titleInput);
    await user.type(titleInput, 'ab');
    await user.click(submitButton);
    expect(
      await screen.findByText('Заголовок должен содержать минимум 3 символа'),
    ).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('показывает состояние loading и успешный результат bug с уверенностью 97%', async () => {
    let resolveRequest!: (res: Response) => void;
    fetchMock.mockImplementationOnce(
      () =>
        new Promise<Response>((resolve) => {
          resolveRequest = resolve;
        }),
    );

    const user = userEvent.setup();
    renderApp();

    const titleInput = screen.getByLabelText(/Заголовок Issue/i);
    await user.click(titleInput);
    await user.paste('500 Internal Server Error при логине с пустым паролем');
    await user.click(screen.getByRole('button', { name: 'Классифицировать' }));

    expect(await screen.findByText('Классифицируем обращение...')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Классифицировать/i })).toBeDisabled();

    resolveRequest(
      createJsonResponse({
        title: '500 Internal Server Error при логине с пустым паролем',
        type: 'bug',
        confidence: 0.97,
        classifiedAt: '2026-12-19T12:00:00.000Z',
      }),
    );

    expect(await screen.findByText('Обращение успешно классифицировано')).toBeInTheDocument();
    expect(screen.getAllByText('bug').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(/97%/).length).toBeGreaterThanOrEqual(1);
    expect(screen.queryByText('Пока нет проверенных обращений')).not.toBeInTheDocument();
  });

  it('отображает подпись needs-triage для типа unknown', async () => {
    fetchMock.mockResolvedValueOnce(
      createJsonResponse({
        title: 'Помогите разобраться',
        type: 'unknown',
        confidence: 0.42,
        classifiedAt: '2026-12-19T12:05:00.000Z',
      }),
    );

    const user = userEvent.setup();
    renderApp();

    const titleInput = screen.getByLabelText(/Заголовок Issue/i);
    await user.click(titleInput);
    await user.paste('Помогите разобраться');
    await user.click(screen.getByRole('button', { name: 'Классифицировать' }));

    expect(await screen.findByText('Обращение успешно классифицировано')).toBeInTheDocument();
    expect(
      screen.getAllByText(/Будет назначен лейбл needs-triage без комментария/).length,
    ).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('unknown').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(/42%/).length).toBeGreaterThanOrEqual(1);
  });

  it('при ошибке 502 сохраняет введённые поля и позволяет повторить запрос до успеха', async () => {
    fetchMock
      .mockResolvedValueOnce(
        createJsonResponse({ error: 'Классификатор n8n временно недоступен' }, 502),
      )
      .mockResolvedValueOnce(
        createJsonResponse({
          title: 'Добавить экспорт CSV',
          type: 'feature',
          confidence: 0.91,
          classifiedAt: '2026-12-19T12:10:00.000Z',
        }),
      );

    const user = userEvent.setup();
    renderApp();

    const titleInput = screen.getByLabelText(/Заголовок Issue/i) as HTMLInputElement;
    const bodyInput = screen.getByLabelText(/Описание Issue/i) as HTMLTextAreaElement;

    await user.click(titleInput);
    await user.paste('Добавить экспорт CSV');
    await user.click(bodyInput);
    await user.paste('Нужна выгрузка таблицы за выбранный период.');
    await user.click(screen.getByRole('button', { name: 'Классифицировать' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Классификатор n8n временно недоступен',
    );
    expect(titleInput).toHaveValue('Добавить экспорт CSV');
    expect(bodyInput).toHaveValue('Нужна выгрузка таблицы за выбранный период.');

    await user.click(screen.getByRole('button', { name: 'Повторить попытку' }));

    expect(await screen.findByText('Обращение успешно классифицировано')).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(screen.getAllByText('feature').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(/91%/).length).toBeGreaterThanOrEqual(1);
  });

  it('защищает от повторной отправки при двойном клике и повторном Enter во время pending-запроса', async () => {
    let resolveRequest!: (res: Response) => void;
    fetchMock.mockImplementationOnce(
      () =>
        new Promise<Response>((resolve) => {
          resolveRequest = resolve;
        }),
    );

    const user = userEvent.setup();
    renderApp();

    const titleInput = screen.getByLabelText(/Заголовок Issue/i);
    const submitButton = screen.getByRole('button', { name: 'Классифицировать' });

    await user.click(titleInput);
    await user.paste('Ошибка синхронизации данных');
    await user.dblClick(submitButton);
    await user.keyboard('{Enter}{Enter}');

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(1);
    });
    expect(screen.getByText('Классифицируем обращение...')).toBeInTheDocument();

    resolveRequest(
      createJsonResponse({
        title: 'Ошибка синхронизации данных',
        type: 'bug',
        confidence: 0.88,
        classifiedAt: '2026-12-19T12:15:00.000Z',
      }),
    );

    expect(await screen.findByText('Обращение успешно классифицировано')).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('проходит полный сценарий: заполнение -> загрузка -> история -> открытие и закрытие модалки', async () => {
    let resolveRequest!: (res: Response) => void;
    fetchMock.mockImplementationOnce(
      () =>
        new Promise<Response>((resolve) => {
          resolveRequest = resolve;
        }),
    );

    const user = userEvent.setup();
    renderApp();

    const title = 'Обновить README и Docker инструкцию';
    const body = 'Добавить описание переменных из .env.example и команды запуска.';

    const titleInput = screen.getByLabelText(/Заголовок Issue/i);
    const bodyInput = screen.getByLabelText(/Описание Issue/i);

    await user.click(titleInput);
    await user.paste(title);
    await user.click(bodyInput);
    await user.paste(body);
    await user.click(screen.getByRole('button', { name: 'Классифицировать' }));

    expect(await screen.findByText('Классифицируем обращение...')).toBeInTheDocument();

    resolveRequest(
      createJsonResponse({
        title,
        type: 'task',
        confidence: 0.93,
        classifiedAt: '2026-12-19T12:20:00.000Z',
      }),
    );

    expect(await screen.findByText('Обращение успешно классифицировано')).toBeInTheDocument();

    // Открытие модального окна через кнопку «Подробнее»
    await user.click(screen.getByRole('button', { name: 'Подробнее' }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText('Детали обращения')).toBeInTheDocument();
    expect(within(dialog).getByText(title)).toBeInTheDocument();
    expect(within(dialog).getByText(body)).toBeInTheDocument();
    expect(within(dialog).getByText('task')).toBeInTheDocument();
    expect(within(dialog).getByText(/93%/)).toBeInTheDocument();

    // Закрытие по кнопке «Закрыть»
    await user.click(within(dialog).getByRole('button', { name: 'Закрыть' }));
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
  });

  it('закрывает модальное окно деталей клавишей Escape и крестиком', async () => {
    const title = 'Проверить закрытие модалки';
    fetchMock.mockResolvedValueOnce(
      createJsonResponse({
        title,
        type: 'bug',
        confidence: 0.9,
        classifiedAt: '2026-12-19T12:25:00.000Z',
      }),
    );

    const user = userEvent.setup();
    renderApp();

    const titleInput = screen.getByLabelText(/Заголовок Issue/i);
    await user.click(titleInput);
    await user.paste(title);
    await user.click(screen.getByRole('button', { name: 'Классифицировать' }));
    expect(await screen.findByText('Обращение успешно классифицировано')).toBeInTheDocument();

    // Открытие кликом по элементу истории и закрытие по Escape
    await user.click(screen.getByRole('button', { name: new RegExp(title) }));
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    await user.keyboard('{Escape}');
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    // Повторное открытие и закрытие крестиком
    await user.click(screen.getByRole('button', { name: 'Подробнее' }));
    const reopened = await screen.findByRole('dialog');
    await user.click(within(reopened).getByRole('button', { name: /^Close$/i }));
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
  });
});
