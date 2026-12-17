import{c as e,l as t,n,r,s as i,t as a,u as o}from"./index-CZOZQyQZ.js";var s=`padding: 2px 6px; border: 1px solid black;`,c=`${s} text-align: right;`,l=e=>(Number(e)||0).toLocaleString(`id-ID`,{maximumFractionDigits:1}),u=(t,r,i=o)=>{let u=e,d=t.db.bank?`${u(t.db.bank)} - ${u(t.db.rekening)}${t.db.atasNama?` a/n ${u(t.db.atasNama)}`:``}`:`-`;return`
    <!-- Bingkai berupa tabel 1 sel: border <div> di Word berubah jadi border paragraf
         dan bisa hilang pada slip yang berurutan. -->
    <table class="slip" width="100%" style="width: 100%; border-collapse: collapse;">
    <tr><td width="100%" style="width: 100%; border: 1.5pt solid black; padding: 8px 12px;">
      <table width="100%" style="width: 100%; border-collapse: collapse;">
        <tr>
          <td style="font-weight: bold;">${u(i.namaPerusahaan)}<br>PROYEK ${u(i.namaProyek)}</td>
          <td style="text-align: right; font-weight: bold; font-size: 13pt;">SLIP GAJI HARIAN</td>
        </tr>
      </table>
      <hr style="border: 0; border-top: 1px solid black; margin: 4px 0 6px;">
      <table width="100%" style="width: 100%; border-collapse: collapse; margin-bottom: 6px;">
        <tr><td style="width: 18%;">Nama</td><td>: <b>${u(t.nama)}</b></td>
            <td style="width: 15%;">Periode</td><td>: ${u(r)}</td></tr>
        <tr><td>Unit Kerja</td><td>: ${u(t.unit)}</td>
            <td>Rekening</td><td>: ${d}</td></tr>
      </table>
      <table width="100%" style="width: 100%; border-collapse: collapse;">
        <tr style="background-color: #f2f2f2;">
          <th style="${s}">Uraian</th><th style="${s}">Jumlah</th>
          <th style="${s}">Tarif (Rp)</th><th style="${s}">Subtotal (Rp)</th>
        </tr>
        <tr><td style="${s}">Upah harian</td><td style="${c}">${l(t.H)} hari</td>
            <td style="${c}">${l(t.upahHarian)}</td><td style="${c}">${l(t.subHarian)}</td></tr>
        <tr><td style="${s}">Lembur</td><td style="${c}">${l(t.L)} jam</td>
            <td style="${c}">${l(t.upahLembur)}</td><td style="${c}">${l(t.subLembur)}</td></tr>
        <tr><td style="${s}">Uang makan</td><td style="${c}">${l(t.UM)} porsi</td>
            <td style="${c}">${l(t.nominalUM)}</td><td style="${c}">${l(t.subUM)}</td></tr>
        <tr><td colspan="3" style="${s} font-weight: bold;">TOTAL DITERIMA</td>
            <td style="${c} font-weight: bold;">${u(n(t.jumlah))}</td></tr>
      </table>
      <p style="margin: 4px 0 8px; font-style: italic;">Terbilang: ${u(a(t.jumlah))}</p>
      <table width="100%" style="width: 100%; border-collapse: collapse; text-align: center;">
        <tr>
          <td style="width: 50%;">Diterima oleh,<br><br><br><u><b>${u(t.nama)}</b></u></td>
          <td style="width: 50%;">${u(i.ttdPersonaliaJabatan)},<br><br><br><u><b>${u(i.ttdPersonaliaNama)}</b></u></td>
        </tr>
      </table>
    </td></tr>
    </table>
    <p style="margin: 0; line-height: 14px;">&nbsp;</p>`},d=(e,t,n)=>{let r=e.map(e=>u(e,t,n));return r.map((e,t)=>t%2==1&&t<r.length-1?e+`<br clear="all" style="page-break-before: always; mso-break-type: section-break;" />`:e).join(``)},f=(e,t,n,i)=>{let a=e.length>0?`${e[0]} s.d. ${e[e.length-1]}`:``;return{periodeText:a,html:d(r(t,n,e,i).map(({gaji:e})=>e),a,i)}},p=(e,n,r,a)=>{let{html:o,periodeText:s}=f(e,n,r,a);i(o,`Slip_Gaji_${t(s)}.doc`,`Slip Gaji`)},m=(e,n,r,a)=>{let o=d(e,n,r),s=a?`${t(a)}_`:``;i(o,`Slip_Gaji_${s}${t(n)}.doc`,`Slip Gaji`)};export{p as generateSlipGaji,m as generateSlipRiwayat};