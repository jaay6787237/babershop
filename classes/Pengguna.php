<?php
declare(strict_types=1);

require_once __DIR__ . '/../config/Database.php';

/**
 * Base Class Pengguna (Superclass)
 * Menerapkan Encapsulation (properti protected + Getter/Setter) serta autentikasi berbasis session.
 */
class Pengguna
{
    protected PDO $db;
    protected ?int $id_pengguna = null;
    protected string $nama = '';
    protected string $no_telepon = '';
    protected string $email = '';
    protected string $username = '';
    protected string $password = '';
    protected string $role = 'pelanggan';

    public function __construct(?int $id_pengguna = null)
    {
        $this->db = Database::getInstance()->getConnection();
        if ($id_pengguna !== null) {
            $this->loadById($id_pengguna);
        }
    }

    // --- Encapsulation: Getters & Setters ---

    public function getIdPengguna(): ?int
    {
        return $this->id_pengguna;
    }

    public function getNama(): string
    {
        return $this->nama;
    }

    public function setNama(string $nama): void
    {
        $this->nama = trim($nama);
    }

    public function getNoTelepon(): string
    {
        return $this->no_telepon;
    }

    public function setNoTelepon(string $no_telepon): void
    {
        $this->no_telepon = trim($no_telepon);
    }

    public function getEmail(): string
    {
        return $this->email;
    }

    public function setEmail(string $email): void
    {
        $this->email = strtolower(trim($email));
    }

    public function getUsername(): string
    {
        return $this->username;
    }

    public function setUsername(string $username): void
    {
        $this->username = trim($username);
    }

    public function setPassword(string $plainPassword): void
    {
        $this->password = password_hash($plainPassword, PASSWORD_BCRYPT);
    }

    public function getRole(): string
    {
        return $this->role;
    }

    public function setRole(string $role): void
    {
        $allowed = ['admin', 'barber', 'pelanggan'];
        if (!in_array($role, $allowed, true)) {
            throw new InvalidArgumentException("Role tidak valid: {$role}");
        }
        $this->role = $role;
    }

    // --- Authentication & Session Management ---

    public function loadById(int $id_pengguna): bool
    {
        $stmt = $this->db->prepare('SELECT * FROM pengguna WHERE id_pengguna = :id LIMIT 1');
        $stmt->execute([':id' => $id_pengguna]);
        $row = $stmt->fetch();
        if (!$row) {
            return false;
        }
        $this->hydrate($row);
        return true;
    }

    protected function hydrate(array $row): void
    {
        $this->id_pengguna = (int)$row['id_pengguna'];
        $this->nama        = (string)$row['nama'];
        $this->no_telepon  = (string)$row['no_telepon'];
        $this->email       = (string)$row['email'];
        $this->username    = (string)$row['username'];
        $this->password    = (string)$row['password'];
        $this->role        = (string)$row['role'];
    }

    public function login(string $username, string $password): bool
    {
        if (session_status() === PHP_SESSION_NONE) {
            session_start();
        }

        $stmt = $this->db->prepare(
            'SELECT * FROM pengguna WHERE username = :username OR email = :username LIMIT 1'
        );
        $stmt->execute([':username' => trim($username)]);
        $user = $stmt->fetch();

        if (!$user || !password_verify($password, $user['password'])) {
            return false;
        }

        $this->hydrate($user);
        session_regenerate_id(true);
        $_SESSION['user_id']   = $this->id_pengguna;
        $_SESSION['username']  = $this->username;
        $_SESSION['nama']      = $this->nama;
        $_SESSION['role']      = $this->role;

        return true;
    }

    public function logout(): void
    {
        if (session_status() === PHP_SESSION_NONE) {
            session_start();
        }
        $_SESSION = [];
        if (ini_get('session.use_cookies')) {
            $params = session_get_cookie_params();
            setcookie(
                session_name(),
                '',
                time() - 42000,
                $params['path'],
                $params['domain'],
                $params['secure'],
                $params['httponly']
            );
        }
        session_destroy();
    }

    public function toArray(): array
    {
        return [
            'id_pengguna' => $this->id_pengguna,
            'nama'        => $this->nama,
            'no_telepon'  => $this->no_telepon,
            'email'       => $this->email,
            'username'    => $this->username,
            'role'        => $this->role,
        ];
    }
}
