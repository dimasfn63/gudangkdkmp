import "./dokumen.css";
import { tanggalIndo, type Kop } from "@/lib/dokumen";

export type SuratData = {
  letter_number: string;
  attachment: string | null;
  subject: string;
  recipient: string;
  place: string | null;
  letter_date: string;
  body: string;
  signer_name: string | null;
  signer_title: string | null;
  cc: string | null;
};

export function SuratKertas({ d, kop }: { d: SuratData; kop: Kop }) {
  const tempat = d.place ?? kop.city;
  return (
    <>
      <style>{`@page{size:A4 portrait;margin:18mm 20mm 15mm} @media print{.srt-isi{padding:0!important;min-height:0!important}.dk-lembar{width:auto!important;min-height:0!important}}`}</style>
      <div className="dk-layar">
        <div className="dk-lembar" style={{ width: "210mm", minHeight: "297mm", overflow: "visible" }}>
          <div className="srt-isi">
            <div className="srt-kop">
              {kop.logo_data && <img src={kop.logo_data} alt="" />}
              <div className="teks">
                <b>{kop.org_name}</b>
                {kop.address && <span>{kop.address}</span>}
                {kop.contact && <span>{kop.contact}</span>}
              </div>
              {kop.logo_data && <div style={{ width: "30mm", flex: "none" }} />}
            </div>

            <div className="srt-tgl">{[tempat, tanggalIndo(d.letter_date)].filter(Boolean).join(", ")}</div>
            <div className="srt-meta"><span>Nomor</span><span>:</span><span>{d.letter_number}</span></div>
            <div className="srt-meta"><span>Lampiran</span><span>:</span><span>{d.attachment || "-"}</span></div>
            <div className="srt-meta"><span>Perihal</span><span>:</span><span><b>{d.subject}</b></span></div>

            <div className="srt-kepada">{d.recipient}</div>
            <div className="srt-badan">{d.body}</div>

            <div className="srt-ttd">
              <div>{[tempat, tanggalIndo(d.letter_date)].filter(Boolean).join(", ")}</div>
              {d.signer_title && <div>{d.signer_title},</div>}
              <div className="ruang" />
              {d.signer_name && <b>{d.signer_name}</b>}
            </div>
            {d.cc && <div className="srt-cc"><b>Tembusan:</b>{"\n"}{d.cc}</div>}
          </div>
        </div>
      </div>
    </>
  );
}
