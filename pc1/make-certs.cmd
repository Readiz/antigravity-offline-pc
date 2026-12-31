@python -x "%~f0" & pause & exit /b
# PC1에서 relay.cmd를 켜 둔 채로 실행합니다.
# PC2의 agy가 믿을 인증서 목록(certs.pem)을 이 파일 옆에 만듭니다.
#   - 공용 인증서: pip에 들어 있는 목록
#   - PC1의 Windows가 믿는 인증서: 회사망이 통신을 검사한다면 회사 인증서가 여기에 있습니다.
# 두 PC의 Windows 설정은 바꾸지 않습니다.
import http.client
import pathlib
import re
import ssl
import sys

from pip._vendor import certifi

RELAY = ("192.168.251.1", 8899)  # relay.cmd에 적힌 주소와 포트
SITES = [
    "accounts.google.com",
    "oauth2.googleapis.com",
    "www.googleapis.com",
    "cloudcode-pa.googleapis.com",
    "businessaicode.googleapis.com",
]
SERVER_AUTH = "1.3.6.1.5.5.7.3.1"
NO_ISSUER = (20, 21)  # OpenSSL: 발급한 인증서를 찾지 못함


def windows_certs(store):
    return [der for der, kind, use in ssl.enum_certificates(store)
            if kind == "x509_asn" and (use is True or SERVER_AUTH in use)]


def public_certs():
    text = pathlib.Path(certifi.__file__).with_name("cacert.pem").read_text("utf-8")
    blocks = re.findall("-----BEGIN CERTIFICATE-----.+?-----END CERTIFICATE-----", text, re.S)
    return [ssl.PEM_cert_to_DER_cert(block) for block in blocks]


def connect(site, certs):
    """certs만 믿는 상태로 중계를 거쳐 접속하고, 사이트 인증서의 발급자를 돌려줍니다."""
    ctx = ssl.SSLContext(ssl.PROTOCOL_TLS_CLIENT)
    for der in certs:
        try:
            ctx.load_verify_locations(cadata=der)
        except ssl.SSLError:
            pass  # 읽을 수 없는 인증서는 agy도 건너뜁니다.
    conn = http.client.HTTPSConnection(RELAY[0], RELAY[1], timeout=15, context=ctx)
    conn.set_tunnel(site, 443)
    try:
        conn.connect()
        issuer = dict(pair for group in conn.sock.getpeercert()["issuer"] for pair in group)
        return issuer.get("organizationName") or issuer.get("commonName") or "?"
    finally:
        conn.close()


def works(site, certs):
    try:
        return bool(connect(site, certs))
    except ssl.SSLError:
        return False


def missing_link(site, certs):
    """회사 검사 장비가 중간 인증서를 빼고 보내면, PC1이 가진 중간 인증서에서 찾습니다."""
    for der in windows_certs("CA"):
        # 혼자서도 통과하면 중간 인증서가 아니라 PC1이 믿지 않는 최상위 인증서라서 쓰지 않습니다.
        if works(site, certs + [der]) and not works(site, [der]):
            return [der]
    return []


def save(certs):
    path = pathlib.Path(__file__).resolve().with_name("certs.pem")
    path.write_bytes("".join(map(ssl.DER_cert_to_PEM_cert, certs)).encode("ascii"))
    return path


sys.stdout.reconfigure(errors="replace")  # 한글을 못 쓰는 창에서도 멈추지 않게 합니다.
certs = list(dict.fromkeys(public_certs() + windows_certs("ROOT")))
print(f"certs.pem을 만들었습니다. 인증서 {len(certs)}개\n  {save(certs)}\n")
print("PC2의 agy처럼 이 목록만 믿고 중계를 거쳐 접속해 봅니다.")

failed = False
for site in SITES:
    try:
        try:
            issuer = connect(site, certs)
        except ssl.SSLCertVerificationError as e:
            if e.verify_code not in NO_ISSUER:
                raise
            certs += missing_link(site, certs)
            issuer = connect(site, certs)
            save(certs)
        print(f"  성공  {site}  (발급: {issuer})")
    except OSError as e:
        failed = True
        print(f"  실패  {site}  ({getattr(e, 'verify_message', None) or e})")

if failed:
    print("\n실패한 곳이 있습니다. relay.cmd 창이 켜져 있는지 확인하고 다시 실행하세요."
          "\n그래도 안 되면 README의 '안 될 때'를 보세요.")
else:
    print("\n모두 성공했습니다. certs.pem을 PC2의 C:\\tools에 복사하세요.")
