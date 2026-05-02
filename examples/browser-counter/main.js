const countElement = document.querySelector('#count');
const incrementButton = document.querySelector('#increment');
const resetButton = document.querySelector('#reset');

if (!(countElement instanceof HTMLElement)) {
  throw new Error('Missing #count element.');
}

if (!(incrementButton instanceof HTMLButtonElement)) {
  throw new Error('Missing #increment button.');
}

if (!(resetButton instanceof HTMLButtonElement)) {
  throw new Error('Missing #reset button.');
}

let count = 0;

const render = () => {
  countElement.textContent = String(count);
};

incrementButton.addEventListener('click', () => {
  count += 1;
  render();
});

resetButton.addEventListener('click', () => {
  count = 0;
  render();
});

render();
