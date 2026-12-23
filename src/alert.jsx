import Swal from 'sweetalert2';

export function showAlert({ title, message, type = 'info', autoClose = false } = {}) {
  const isAuto = autoClose === true;
  return Swal.fire({
    icon: type,
    title: title || '',
    html: `<div class="adm-alert-msg">${message || ''}</div>`,
    confirmButtonText: 'OK',
    showConfirmButton: !isAuto,
    showCancelButton: false,
    showCloseButton: false,
    buttonsStyling: false,
    allowOutsideClick: false,
    allowEscapeKey: true,
    timer: isAuto ? 2000 : undefined,
    timerProgressBar: isAuto,
    customClass: {
      popup: 'adm-alert-popup',
      title: 'adm-alert-title',
      content: 'adm-alert-content',
      confirmButton: 'adm-alert-confirm'
    },
  });
}
