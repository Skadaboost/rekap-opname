import{a as e,c as t,n,o as r,s as i,t as a}from"./index-CJ0eLz1J.js";import{t as o}from"./terbilang-Cl8jbl9n.js";var s=`padding: 2px 6px; border: 1px solid black;`,c=`${s} text-align: right;`,l=e=>(Number(e)||0).toLocaleString(`id-ID`,{maximumFractionDigits:1}),u=(e,n,i=t)=>{let u=r,d=e.db.bank?`${u(e.db.bank)} - ${u(e.db.rekening)}${e.db.atasNama?` a/n ${u(e.db.atasNama)}`:``}`:`-`;return`
    <div class="slip" style="border: 1.5px solid black; padding: 8px 12px; margin-bottom: 14px;">
      <table style="width: 100%; border-collapse: collapse;">
        <tr>
          <td style="font-weight: bold;">${u(i.namaPerusahaan)}<br>PROYEK ${u(i.namaProyek)}</td>
          <td style="text-align: right; font-weight: bold; font-size: 13pt;">SLIP GAJI HARIAN</td>
        </tr>
      </table>
      <hr style="border: 0; border-top: 1px solid black; margin: 4px 0 6px;">
      <table style="width: 100%; border-collapse: collapse; margin-bottom: 6px;">
        <tr><td style="width: 18%;">Nama</td><td>: <b>${u(e.nama)}</b></td>
            <td style="width: 15%;">Periode</td><td>: ${u(n)}</td></tr>
        <tr><td>Unit Kerja</td><td>: ${u(e.unit)}</td>
            <td>Rekening</td><td>: ${d}</td></tr>
      </table>
      <table style="width: 100%; border-collapse: collapse;">
        <tr style="background-color: #f2f2f2;">
          <th style="${s}">Uraian</th><th style="${s}">Jumlah</th>
          <th style="${s}">Tarif (Rp)</th><th style="${s}">Subtotal (Rp)</th>
        </tr>
        <tr><td style="${s}">Upah harian</td><td style="${c}">${l(e.H)} hari</td>
            <td style="${c}">${l(e.upahHarian)}</td><td style="${c}">${l(e.subHarian)}</td></tr>
        <tr><td style="${s}">Lembur</td><td style="${c}">${l(e.L)} jam</td>
            <td style="${c}">${l(e.upahLembur)}</td><td style="${c}">${l(e.subLembur)}</td></tr>
        <tr><td style="${s}">Uang makan</td><td style="${c}">${l(e.UM)} porsi</td>
            <td style="${c}">${l(e.nominalUM)}</td><td style="${c}">${l(e.subUM)}</td></tr>
        <tr><td colspan="3" style="${s} font-weight: bold;">TOTAL DITERIMA</td>
            <td style="${c} font-weight: bold;">${u(a(e.jumlah))}</td></tr>
      </table>
      <p style="margin: 4px 0 8px; font-style: italic;">Terbilang: ${u(o(e.jumlah))}</p>
      <table style="width: 100%; border-collapse: collapse; text-align: center;">
        <tr>
          <td style="width: 50%;">Diterima oleh,<br><br><br><u><b>${u(e.nama)}</b></u></td>
          <td style="width: 50%;">${u(i.ttdPersonaliaJabatan)},<br><br><br><u><b>${u(i.ttdPersonaliaNama)}</b></u></td>
        </tr>
      </table>
    </div>`},d=(e,t,r,i)=>{let a=e.length>0?`${e[0]} s.d. ${e[e.length-1]}`:``,o=n(t,r,e,i).map(({gaji:e})=>u(e,a,i));return{periodeText:a,html:o.map((e,t)=>t%2==1&&t<o.length-1?e+`<br clear="all" style="page-break-before: always; mso-break-type: section-break;" />`:e).join(``)}},f=(t,n,r,a)=>{let{html:o,periodeText:s}=d(t,n,r,a);e(o,`Slip_Gaji_${i(s)}.doc`,`Slip Gaji`)};export{f as generateSlipGaji};