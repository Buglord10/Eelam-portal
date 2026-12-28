// Public statistics: aggregate counts only, never names or personal details.
export async function stats({ DB, send }) {
 const one = async (sql, ...v) => { try { return (await DB.prepare(sql).bind(...v).first())?.n || 0; } catch { return 0; } };
 const d = new Date(), month = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1);
 const [citizens, residents, applications, laws, petitions, elections, businesses, permits, licences, crossings, places, news] = await Promise.all([
  one("SELECT COUNT(*) AS n FROM apps WHERE json_extract(data,'$.type')='citizen' AND json_extract(data,'$.status')='Approved'"),
  one("SELECT COUNT(*) AS n FROM apps WHERE json_extract(data,'$.type')='resident' AND json_extract(data,'$.status')='Approved'"),
  one('SELECT COUNT(*) AS n FROM apps'),
  one("SELECT COUNT(*) AS n FROM docs WHERE kind='law'"),
  one("SELECT COUNT(*) AS n FROM docs WHERE kind='petition'"),
  one("SELECT COUNT(*) AS n FROM docs WHERE kind='election'"),
  one("SELECT COUNT(*) AS n FROM records WHERE kind='business' AND json_extract(data,'$.status')='Registered'"),
  one("SELECT COUNT(*) AS n FROM records WHERE kind='permit' AND json_extract(data,'$.status')='Approved'"),
  one("SELECT COUNT(*) AS n FROM records WHERE kind IN ('driver','boat','air') AND json_extract(data,'$.status')='Approved'"),
  one("SELECT COUNT(*) AS n FROM travel WHERE json_extract(data,'$.at')>=?", month),
  one('SELECT COUNT(*) AS n FROM sites'),
  one('SELECT COUNT(*) AS n FROM news')
 ]);
 return send(200, { citizens, residents, applications, laws, petitions, elections, businesses, permits, licences, crossings, places, news, month });
}
