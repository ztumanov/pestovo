const form = document.querySelector('form'), panel = document.querySelector('section');
const statusBox = document.querySelector('#status');
let csrf;
async function request(body) {
  document.querySelectorAll('button').forEach(b => b.disabled = true);
  statusBox.textContent = '';
  try {
    const response = await fetch('/api/auth.php', body ? {
      method:'POST', headers:{'Content-Type':'application/json','X-CSRF-Token':csrf},
      body: JSON.stringify(body)
    } : {});
    if (!response.ok) {
      statusBox.textContent = ({
        400:'Проверьте данные. Пароль должен занимать не более 72 байт.',
        401:'Неверный логин или пароль, либо сеанс истёк.',
        403:'Сеанс устарел или соединение не защищено. Обновите страницу.',
        429:'Слишком много попыток. Повторите через ' + Math.ceil(Number(response.headers.get('Retry-After'))/60) + ' мин.'
      })[response.status] || 'Сервис временно недоступен.';
      if (response.status===403 || response.status===401) { panel.hidden=true; showWorkspace(null); form.hidden=false; }
      return;
    }
    const data = await response.json();
    csrf = data.csrf;
    showWorkspace(data.profile);
    form.hidden = Boolean(data.login);
    panel.hidden = !form.hidden;
    panel.querySelector('p').textContent = data.profile ? data.login+' · '+roles[data.profile.role] : '';
  } catch {
    statusBox.textContent = 'Не удалось проверить сеанс. Обновите страницу.';
  } finally {
    form.elements.password.value = '';
    document.querySelectorAll('button').forEach(b => b.disabled = false);
  }
}
form.onsubmit = event => {
  event.preventDefault();
  request({action:'login',...Object.fromEntries(new FormData(form))});
};
panel.querySelectorAll('button').forEach(b => b.onclick = () => request({action:b.id}));
request();

