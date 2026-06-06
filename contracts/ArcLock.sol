// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

contract ArcLock {
    struct Vault {
        address owner;
        uint256 amount;
        uint256 unlockAt;
        string label;
        bool withdrawn;
        uint256 createdAt;
    }

    Vault[] public vaults;
    mapping(address => uint256[]) private ownerVaults;

    event Locked(uint256 indexed id, address owner, uint256 amount, uint256 unlockAt);
    event Unlocked(uint256 indexed id, address owner, uint256 amount);

    function lock(uint256 durationDays, string calldata label) external payable {
        require(msg.value > 0, "Amount required");
        require(durationDays > 0 && durationDays <= 3650, "1-3650 days");
        uint256 id = vaults.length;
        vaults.push(Vault(msg.sender, msg.value, block.timestamp + durationDays * 1 days, label, false, block.timestamp));
        ownerVaults[msg.sender].push(id);
        emit Locked(id, msg.sender, msg.value, vaults[id].unlockAt);
    }

    function unlock(uint256 id) external {
        Vault storage v = vaults[id];
        require(msg.sender == v.owner, "Not owner");
        require(!v.withdrawn, "Already withdrawn");
        require(block.timestamp >= v.unlockAt, "Still locked");
        v.withdrawn = true;
        (bool ok,) = payable(msg.sender).call{value: v.amount}("");
        require(ok, "Transfer failed");
        emit Unlocked(id, msg.sender, v.amount);
    }

    function getMyVaults(address user) external view returns (Vault[] memory) {
        uint256[] memory ids = ownerVaults[user];
        Vault[] memory result = new Vault[](ids.length);
        for (uint256 i = 0; i < ids.length; i++) result[i] = vaults[ids[i]];
        return result;
    }

    function getMyVaultIds(address user) external view returns (uint256[] memory) { return ownerVaults[user]; }
}
